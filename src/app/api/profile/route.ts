import { requireTeacher } from "@/lib/auth";
import { fail, handle, ok, parseBody } from "@/lib/api";
import { profileSchema } from "@/lib/validation";
import { getOwnProfile, updateProfile } from "@/lib/services/teachers";

export async function GET() {
  return handle(async () => {
    const user = await requireTeacher();
    return ok(await getOwnProfile(user.userId, user.teacherId));
  });
}

export async function PUT(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const input = await parseBody(request, profileSchema);
    const row = await updateProfile(user.userId, user.teacherId, input);
    if (!row) return fail("NOT_FOUND", 404);
    return ok(row);
  });
}
