import { requireTeacher } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { paymentSchema } from "@/lib/validation";
import { createPayment, listPayments } from "@/lib/services/payments";

export async function GET() {
  return handle(async () => {
    const user = await requireTeacher();
    return ok(await listPayments(user.userId, user.teacherId));
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const input = await parseBody(request, paymentSchema);
    return ok(await createPayment(user.userId, user.teacherId, input), 201);
  });
}
