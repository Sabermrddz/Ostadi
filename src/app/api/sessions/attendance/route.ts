import { requireTeacher } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { attendanceSchema } from "@/lib/validation";
import { markAttendance } from "@/lib/services/sessions";

/** Marking "absent" queues a guardian alert through a database trigger. */
export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const input = await parseBody(request, attendanceSchema);
    return ok(await markAttendance(user.userId, input.session_id, input.status));
  });
}
