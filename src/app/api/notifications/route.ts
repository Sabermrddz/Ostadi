import { requireTeacher } from "@/lib/auth";
import { handle, ok } from "@/lib/api";
import { listNotifications } from "@/lib/services/stats";

export async function GET() {
  return handle(async () => {
    const user = await requireTeacher();
    return ok(await listNotifications(user.userId, user.teacherId));
  });
}
