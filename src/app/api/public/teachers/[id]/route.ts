import { fail, handle, ok } from "@/lib/api";
import { getPublicTeacher } from "@/lib/services/search";
import { uuidSchema } from "@/lib/validation";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const parsed = uuidSchema.safeParse(id);
    if (!parsed.success) return fail("NOT_FOUND", 404);
    const teacher = await getPublicTeacher(parsed.data);
    if (!teacher) return fail("NOT_FOUND", 404);
    return ok(teacher);
  });
}
