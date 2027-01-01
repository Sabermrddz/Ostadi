import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

/**
 * Storage abstraction — mirrors the Supabase Storage API surface we need.
 *
 * Verification documents are PRIVATE: they are written to a non-public bucket
 * and only ever surfaced through an authenticated admin route that streams the
 * file. In production `SupabaseStorageAdapter` uses a private bucket plus
 * short-lived signed URLs; the calling code is identical.
 */

export interface StoredFile {
  path: string;
  size: number;
  contentType: string;
}

export interface DownloadedFile {
  data: Uint8Array;
  contentType: string;
}

export interface StorageAdapter {
  readonly id: string;
  upload(bucket: string, file: File, opts?: { prefix?: string }): Promise<StoredFile>;
  resolveUrl(bucket: string, filePath: string): Promise<string>;
  download(bucket: string, filePath: string): Promise<DownloadedFile | null>;
}

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);

export class UploadError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

function assertValid(file: File) {
  if (!file || file.size === 0) throw new UploadError("FILE_REQUIRED");
  if (file.size > MAX_BYTES) throw new UploadError("FILE_TOO_LARGE");
  if (!ALLOWED.has(file.type)) throw new UploadError("FILE_TYPE_NOT_ALLOWED");
}

function fileNameFor(file: File, prefix?: string) {
  const ext = file.name.includes(".") ? file.name.split(".").pop()!.slice(0, 8) : "bin";
  return `${prefix ? `${prefix}/` : ""}${randomUUID()}.${ext}`;
}

function contentTypeForPath(filePath: string) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

class LocalStorageAdapter implements StorageAdapter {
  readonly id = "local";
  private root = process.env.STORAGE_LOCAL_DIR ?? "./storage";

  async upload(bucket: string, file: File, opts?: { prefix?: string }): Promise<StoredFile> {
    assertValid(file);
    const name = fileNameFor(file, opts?.prefix);
    const dest = path.join(/*turbopackIgnore: true*/ process.cwd(), this.root, bucket, name);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, Buffer.from(await file.arrayBuffer()));
    return { path: name, size: file.size, contentType: file.type };
  }

  async resolveUrl(bucket: string, filePath: string) {
    // Served only by the authenticated admin route, never statically.
    return `/api/admin/documents?bucket=${encodeURIComponent(bucket)}&path=${encodeURIComponent(filePath)}`;
  }

  async download(bucket: string, filePath: string): Promise<DownloadedFile | null> {
    const root = path.resolve(/*turbopackIgnore: true*/ process.cwd(), this.root, bucket);
    const target = path.resolve(/*turbopackIgnore: true*/ root, filePath);
    if (!target.startsWith(root + path.sep)) return null;
    try {
      const data = await readFile(target);
      return { data: new Uint8Array(data), contentType: contentTypeForPath(target) };
    } catch {
      return null;
    }
  }
}

class SupabaseStorageAdapter implements StorageAdapter {
  readonly id = "supabase";

  private client() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error(
        "[storage] NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for the Supabase storage provider.",
      );
    }
    return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async upload(bucket: string, file: File, opts?: { prefix?: string }): Promise<StoredFile> {
    assertValid(file);
    const name = fileNameFor(file, opts?.prefix);
    const { error } = await this.client()
      .storage.from(bucket)
      .upload(name, file, { upsert: false, contentType: file.type });
    if (error) throw new Error(`[storage] upload failed: ${error.message}`);
    return { path: name, size: file.size, contentType: file.type };
  }

  async resolveUrl(bucket: string, filePath: string): Promise<string> {
    const supabase = this.client();
    if (bucket === BUCKET_AVATARS) {
      return supabase.storage.from(bucket).getPublicUrl(filePath).data.publicUrl;
    }
    const { data, error } = await supabase.storage.from(bucket).createSignedUrl(filePath, 60);
    if (error || !data?.signedUrl) {
      throw new Error(`[storage] signed URL failed: ${error?.message ?? "unknown error"}`);
    }
    return data.signedUrl;
  }

  async download(bucket: string, filePath: string): Promise<DownloadedFile | null> {
    const { data, error } = await this.client().storage.from(bucket).download(filePath);
    if (error || !data) return null;
    const contentType = data.type || contentTypeForPath(filePath);
    return { data: new Uint8Array(await data.arrayBuffer()), contentType };
  }
}

export const BUCKET_VERIFICATION = "verification-documents"; // private
export const BUCKET_AVATARS = "avatars"; // public-readable

export function getStorage(): StorageAdapter {
  return process.env.STORAGE_DRIVER === "supabase"
    ? new SupabaseStorageAdapter()
    : new LocalStorageAdapter();
}
