import { getAuthProvider } from "@/lib/auth";
import { fail, handle, ok, parseBody } from "@/lib/api";
import { resetSchema } from "@/lib/validation";

export async function POST(request: Request) {
  return handle(async () => {
    const input = await parseBody(request, resetSchema);
    const done = await getAuthProvider().consumeRecoveryToken(input.token, input.password);
    if (!done) return fail("INVALID_TOKEN", 400);
    return ok({ reset: true });
  });
}
