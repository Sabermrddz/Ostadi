import { getAuthProvider } from "@/lib/auth";
import { handle, ok, parseBody } from "@/lib/api";
import { forgotSchema } from "@/lib/validation";

export async function POST(request: Request) {
  return handle(async () => {
    const { email } = await parseBody(request, forgotSchema);
    const token = await getAuthProvider().createRecoveryToken(email);
    // The response never reveals whether the address exists. In production the
    // token is emailed; in development it is returned so the flow is testable.
    return ok({
      sent: true,
      devToken: process.env.NODE_ENV === "production" ? undefined : token,
    });
  });
}
