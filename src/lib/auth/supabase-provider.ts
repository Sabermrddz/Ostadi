import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import { AuthError, type AuthProvider, type AuthUser } from "./types";

/**
 * Production auth provider for Supabase Cloud.
 *
 * The cloud `auth` schema is owned by Supabase Auth: it must be written
 * through the Auth Admin API (`supabase.auth.admin.*`), never with SQL —
 * direct INSERT/SELECT on auth.users fails with 42501 (surfaced as 403).
 * Identity (passwords, emails) lives in Supabase Auth; everything else
 * (teachers, students, …) stays in `public.*` via the existing SQL services.
 *
 * Sessions are still the app's own `ostadi_session` JWT cookie (see
 * createSession): Supabase is only used to verify credentials and manage
 * the auth user record.
 */

function serviceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "[auth] NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for the Supabase auth provider.",
    );
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function anonClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("[auth] NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function mapUser(user: User): AuthUser {
  return {
    id: user.id,
    email: user.email ?? "",
    phone: (user.phone as string) || null,
    createdAt: user.created_at,
  };
}

function isEmailTaken(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("already been registered") ||
    m.includes("already registered") ||
    m.includes("already exists") ||
    m.includes("duplicate")
  );
}

export const SupabaseAuthProvider: AuthProvider = {
  async signUp({ email, password }) {
    // NOTE: phone is intentionally NOT sent to Supabase (it requires E.164
    // and would reject local DZ numbers). The phone number is stored on the
    // teacher profile by the signup route instead.
    const admin = serviceClient();
    const normalized = email.trim().toLowerCase();
    const { data, error } = await admin.auth.admin.createUser({
      email: normalized,
      password,
      email_confirm: true,
    });
    if (error) {
      if (isEmailTaken(error.message)) throw new AuthError("EMAIL_TAKEN");
      throw new Error(`[auth] signUp failed: ${error.message}`);
    }
    return mapUser(data.user);
  },

  async signInWithPassword({ email, password }) {
    const client = anonClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      if (error.message.toLowerCase().includes("invalid login credentials")) return null;
      throw new Error(`[auth] signIn failed: ${error.message}`);
    }
    return data.user ? mapUser(data.user) : null;
  },

  async getUserById(id) {
    const admin = serviceClient();
    const { data, error } = await admin.auth.admin.getUserById(id);
    if (error || !data.user) return null;
    return mapUser(data.user);
  },

  async getUserByEmail(email) {
    const admin = serviceClient();
    const normalized = email.trim().toLowerCase();
    // No direct by-email endpoint: page through the user list (fine at our scale).
    for (let page = 1; page <= 5; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 100 });
      if (error) throw new Error(`[auth] listUsers failed: ${error.message}`);
      const found = data.users.find((u) => (u.email ?? "").toLowerCase() === normalized);
      if (found) return mapUser(found);
      if (data.users.length < 100) break;
    }
    return null;
  },

  async createRecoveryToken(email) {
    // Native Supabase recovery: generateLink emails nothing by itself — it
    // returns an action_link carrying a one-time token_hash, which we hand
    // back (dev) / email (prod) exactly like the previous custom token.
    const admin = serviceClient();
    const { data, error } = await admin.auth.admin.generateLink({
      type: "recovery",
      email: email.trim().toLowerCase(),
    });
    if (error || !data.properties) return null; // never disclose existence
    // verifyOtp() expects the hashed token. Fall back to the link's token
    // parameter for older Supabase versions that only return action_link.
    if (data.properties.hashed_token) return data.properties.hashed_token;
    try {
      return new URL(data.properties.action_link).searchParams.get("token");
    } catch {
      return null;
    }
  },

  async consumeRecoveryToken(token, newPassword) {
    try {
      const client = anonClient();
      const { data, error } = await client.auth.verifyOtp({ token_hash: token, type: "recovery" });
      if (error || !data.user) return false;
      const admin = serviceClient();
      const { error: updateError } = await admin.auth.admin.updateUserById(data.user.id, {
        password: newPassword,
      });
      return !updateError;
    } catch {
      return false;
    }
  },
};
