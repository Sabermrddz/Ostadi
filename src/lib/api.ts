import { NextResponse } from "next/server";
import { ZodError, type ZodTypeAny, type z } from "zod";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth";
import { ServiceError } from "@/lib/services/students";
import { fieldErrors } from "@/lib/validation";

export function ok<T>(data: T, init?: number) {
  return NextResponse.json({ ok: true, data }, { status: init ?? 200 });
}

export function fail(code: string, status = 400, fields?: Record<string, string>) {
  return NextResponse.json({ ok: false, error: code, fields }, { status });
}

/** Parses a JSON body (or form data) against a schema; throws a typed 422 on failure. */
export async function parseBody<S extends ZodTypeAny>(request: Request, schema: S): Promise<z.infer<S>> {
  const contentType = request.headers.get("content-type") ?? "";
  let raw: unknown;
  if (contentType.includes("application/json")) {
    raw = await request.json().catch(() => ({}));
  } else {
    const form = await request.formData();
    const obj: Record<string, unknown> = {};
    for (const [key, value] of form.entries()) {
      if (key.endsWith("[]")) {
        const k = key.slice(0, -2);
        (obj[k] ??= [] as unknown[]) as unknown[];
        (obj[k] as unknown[]).push(value);
      } else {
        obj[key] = value;
      }
    }
    raw = obj;
  }
  return schema.parse(raw);
}

/** Wraps a handler so every known error becomes a stable JSON error code. */
export function handle(fn: () => Promise<Response>): Promise<Response> {
  return fn().catch((err) => {
    if (err instanceof ZodError) return fail("VALIDATION_FAILED", 422, fieldErrors(err));
    if (err instanceof UnauthorizedError) return fail(err.code, 401);
    if (err instanceof ForbiddenError) return fail("FORBIDDEN", 403);
    if (err instanceof ServiceError) return fail(err.code, 409);
    const message = (err as Error)?.message ?? "UNKNOWN";
    if (message.includes("permission denied") || message.includes("row-level security")) {
      return fail("FORBIDDEN", 403);
    }
    console.error("[api]", err);
    return fail("INTERNAL_ERROR", 500);
  });
}
