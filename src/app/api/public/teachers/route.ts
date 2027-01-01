import { handle, ok } from "@/lib/api";
import { searchSchema } from "@/lib/validation";
import { searchTeachers } from "@/lib/services/search";

/**
 * Public search. Reads the public_teacher_cards view as `anon`, so it can only
 * ever return teachers with is_public = true AND verification_status =
 * 'verified'. No private column is reachable from this endpoint.
 */
export async function GET(request: Request) {
  return handle(async () => {
    const url = new URL(request.url);
    const raw = Object.fromEntries(url.searchParams.entries());
    const params = searchSchema.parse(raw);
    return ok(await searchTeachers(params));
  });
}
