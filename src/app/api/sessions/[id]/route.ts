import { requireTeacher } from "@/lib/auth";
import { fail, handle, ok, parseBody } from "@/lib/api";
import { sessionUpdateSchema } from "@/lib/validation";
import { deleteSession, updateSession } from "@/lib/services/sessions";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireTeacher();
    const { id } = await params;
    const input = await parseBody(request, sessionUpdateSchema);
    const row = await updateSession(user.userId, id, input);
    if (!row) return fail("NOT_FOUND", 404);
    return ok(row);
  });
}

export async function DELETE(_request: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireTeacher();
    const { id } = await params;
    const done = await deleteSession(user.userId, id);
    if (!done) return fail("NOT_FOUND", 404);
    return ok({ deleted: true });
  });
}
