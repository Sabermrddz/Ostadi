import { createSession, getAuthProvider } from "@/lib/auth";
import { fail, handle, ok, parseBody } from "@/lib/api";
import { loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  return handle(async () => {
    const input = await parseBody(request, loginSchema);
    const user = await getAuthProvider().signInWithPassword(input);
    if (!user) return fail("INVALID_CREDENTIALS", 401);
    await createSession(user.id);
    return ok({ userId: user.id });
  });
}
