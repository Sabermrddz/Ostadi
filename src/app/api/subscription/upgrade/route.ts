import { requireTeacher } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { z } from "zod";
import { requestUpgrade } from "@/lib/services/community";

const schema = z.object({ plan: z.enum(["basic", "pro"]) });

/**
 * Upgrade request. Goes through the PaymentGateway abstraction
 * (src/lib/payments/gateway.ts). With PAYMENT_PROVIDER=manual no money moves:
 * the request is queued for an administrator.
 */
export async function POST(request: Request) {
  return handle(async () => {
    const user = await requireTeacher();
    const { plan } = await parseBody(request, schema);
    const origin = new URL(request.url).origin;
    const checkout = await requestUpgrade(user.userId, user.teacherId, plan, origin);
    return ok(checkout);
  });
}
