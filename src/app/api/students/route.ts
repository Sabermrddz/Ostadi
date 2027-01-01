import { requireTeacher } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { studentSchema } from "@/lib/validation";
import { createStudent, listStudents } from "@/lib/services/students";

export async function GET() {
  return handle(async () => {
    const user = await requireTeacher();
    return ok(await listStudents(user.userId, user.teacherId));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const input = await parseBody(request, studentSchema);
    return ok(await createStudent(user.userId, user.teacherId, input), 201);
  });
}
