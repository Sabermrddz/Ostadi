import { requireTeacher } from "@/lib/auth";
import { handle, ok } from "@/lib/api";
import { markNotificationSent } from "@/lib/services/stats";

export async function PATCH(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireTeacher();
    const { id } = await params;
    return ok(await markNotificationSent(user.userId, id));
  });
}
