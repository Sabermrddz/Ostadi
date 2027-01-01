import { requireTeacher } from "@/lib/auth";
import { handle, ok } from "@/lib/api";
import { generateMonthlyPayments } from "@/lib/services/payments";

export async function POST() {
  return handle(async () => {
    const user = await requireTeacher();
    const count = await generateMonthlyPayments(user.userId, user.teacherId);
    return ok({ count });
  });
}
