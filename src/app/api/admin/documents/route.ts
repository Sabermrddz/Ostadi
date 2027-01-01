import { requireAdmin } from "@/lib/auth";
import { fail, handle } from "@/lib/api";
import { getStorage } from "@/lib/storage";

/**
 * Streams a verification document to an authenticated administrator only.
 * The bucket is never served statically, and the path is sanitised so no
 * traversal outside the bucket is possible. Works with both the local
 * filesystem adapter and Supabase Storage.
 */
export async function GET(request: Request) {
  return handle(async () => {
    await requireAdmin();
    const url = new URL(request.url);
    const bucket = url.searchParams.get("bucket") ?? "";
    const filePath = url.searchParams.get("path") ?? "";
    if (!/^[a-z0-9-]+$/.test(bucket) || !filePath || filePath.includes("..")) {
      return fail("BAD_REQUEST", 400);
    }

    const file = await getStorage().download(bucket, filePath);
    if (!file) return fail("NOT_FOUND", 404);

    return new Response(new Uint8Array(file.data), {
      headers: { "content-type": file.contentType, "cache-control": "private, no-store" },
    });
  });
}
