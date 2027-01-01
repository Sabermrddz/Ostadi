/**
 * Auth abstraction.
 *
 * The app only ever talks to `AuthProvider`. Locally that is `LocalAuthProvider`
 * (bcrypt + the auth.users table, identical shape to Supabase's). In production
 * you drop in a provider backed by @supabase/supabase-js Auth — signature for
 * signature — and nothing else in the codebase changes.
 */

export interface AuthUser {
  id: string;
  email: string;
  phone: string | null;
  createdAt: string;
}

export interface AuthProvider {
  signUp(input: { email: string; password: string; phone?: string | null }): Promise<AuthUser>;
  signInWithPassword(input: { email: string; password: string }): Promise<AuthUser | null>;
  getUserById(id: string): Promise<AuthUser | null>;
  getUserByEmail(email: string): Promise<AuthUser | null>;
  createRecoveryToken(email: string): Promise<string | null>;
  consumeRecoveryToken(token: string, newPassword: string): Promise<boolean>;
}

export class AuthError extends Error {
  code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.code = code;
  }
}
