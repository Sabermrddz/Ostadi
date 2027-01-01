import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { asService, asUser } from "@/lib/db";
import { LocalAuthProvider } from "./local-provider";
import { SupabaseAuthProvider } from "./supabase-provider";
import type { AuthProvider } from "./types";

export * from "./types";

export const SESSION_COOKIE = "ostadi_session";
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

export function getAuthProvider(): AuthProvider {
  // DB_DRIVER=supabase → Supabase Cloud: identity via the Auth Admin API
  // (direct SQL on the cloud auth schema is denied by Supabase).
  // Anything else → LocalAuthProvider (local Postgres + local-shim.sql).
  if ((process.env.DB_DRIVER ?? "").trim().toLowerCase() === "supabase") {
    return SupabaseAuthProvider;
  }
  return LocalAuthProvider;
}

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET is not set");
  return new TextEncoder().encode(value);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId, role: "authenticated" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getUserId(): Promise<string | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return (payload.sub as string) ?? null;
  } catch {
    return null;
  }
}

export interface CurrentUser {
  userId: string;
  email: string;
  teacherId: string | null;
  teacherName: string | null;
  verificationStatus: "pending" | "verified" | "rejected" | null;
  isPublic: boolean;
  plan: "free" | "basic" | "pro";
  limits: { max_students: number | null; public_profile: boolean; online_booking: boolean; max_offers: number };
  isAdmin: boolean;
}

/** Full identity for the signed-in user, or null. Safe to call in any server component. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const userId = await getUserId();
  if (!userId) return null;

  try {
    // Identity (email) comes from the auth provider; everything else from
    // public.* — never from the auth schema, which is unreadable via SQL
    // on Supabase Cloud.
    const authUser = await getAuthProvider().getUserById(userId);
    if (!authUser) return null;

    return await asService(async (db) => {
      const row = await db.one(
        `select t.id as teacher_id,
                t.full_name,
                t.verification_status,
                t.is_public,
                coalesce(public.teacher_plan(t.id), 'free') as plan
           from public.teachers t
          where t.user_id = $1`,
        [userId],
      );
      // Admins are not necessarily teachers (e.g. the seeded admin account),
      // so this must be checked independently of the teacher row.
      const adminRow = await db.one<{ is_admin: boolean }>(
        "select true as is_admin from public.admin_users where user_id = $1",
        [userId],
      );

      const plan = (row?.plan ?? "free") as CurrentUser["plan"];
      const limits = await db.one<{ plan_limits: CurrentUser["limits"] }>(
        "select public.plan_limits($1::plan_tier) as plan_limits",
        [plan],
      );

      return {
        userId,
        email: authUser.email,
        teacherId: row?.teacher_id ?? null,
        teacherName: row?.full_name ?? null,
        verificationStatus: row?.verification_status ?? null,
        isPublic: Boolean(row?.is_public),
        plan,
        limits: limits!.plan_limits,
        isAdmin: Boolean(adminRow?.is_admin),
      };
    });
  } catch (err) {
    // Never crash a public page because the DB is down — treat as logged out.
    console.error("[auth] getCurrentUser failed, returning null:", (err as Error)?.message ?? err);
    return null;
  }
}

/** Throws if not signed in. Use in dashboard route handlers. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new UnauthorizedError();
  return user;
}

/** Throws if not signed in or has no teacher profile. */
export async function requireTeacher(): Promise<CurrentUser & { teacherId: string }> {
  const user = await requireUser();
  if (!user.teacherId) throw new UnauthorizedError("NO_TEACHER_PROFILE");
  return user as CurrentUser & { teacherId: string };
}

export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (!user.isAdmin) throw new ForbiddenError();
  return user;
}

export class UnauthorizedError extends Error {
  code: string;
  constructor(code = "UNAUTHORIZED") {
    super(code);
    this.code = code;
  }
}

export class ForbiddenError extends Error {
  code = "FORBIDDEN";
}

/** Runs a query with the caller's identity so RLS applies. */
export function withCurrentUser<T>(userId: string, fn: Parameters<typeof asUser<T>>[1]) {
  return asUser(userId, fn);
}
