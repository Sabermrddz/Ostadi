import { AuthError, createSession, getAuthProvider } from "@/lib/auth";
import { handle, fail, ok, parseBody } from "@/lib/api";
import { signupSchema } from "@/lib/validation";
import { createTeacherForUser } from "@/lib/services/teachers";

export async function POST(request: Request) {
  return handle(async () => {
    const input = await parseBody(request, signupSchema);
    const auth = getAuthProvider();

    let user;
    try {
      user = await auth.signUp({ email: input.email, password: input.password, phone: input.phone });
    } catch (err) {
      if (err instanceof AuthError && err.code === "EMAIL_TAKEN") return fail("EMAIL_TAKEN", 409);
      throw err;
    }

    // Teacher profile + automatic "free" subscription (database trigger).
    const teacher = await createTeacherForUser(user.id, {
      full_name: input.full_name,
      phone: input.phone,
      wilaya: input.wilaya,
      subjects: input.subjects,
      levels: input.levels,
      price_per_session: input.price_per_session ?? null,
      lesson_mode: input.lesson_mode,
    });

    await createSession(user.id);
    return ok({ userId: user.id, teacherId: teacher!.id }, 201);
  });
}
