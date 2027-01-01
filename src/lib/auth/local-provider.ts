import bcrypt from "bcryptjs";
import { randomUUID } from "node:crypto";
import { asService } from "@/lib/db";
import { AuthError, type AuthProvider, type AuthUser } from "./types";

const ROUNDS = 10;

function mapUser(row: any): AuthUser {
  return {
    id: row.id,
    email: row.email,
    phone: row.phone ?? null,
    createdAt: row.created_at,
  };
}

export const LocalAuthProvider: AuthProvider = {
  async signUp({ email, password, phone }) {
    const normalized = email.trim().toLowerCase();
    const hash = await bcrypt.hash(password, ROUNDS);
    return asService(async (db) => {
      const exists = await db.one("select id from auth.users where email = $1", [normalized]);
      if (exists) throw new AuthError("EMAIL_TAKEN");
      const row = await db.one(
        `insert into auth.users (email, encrypted_password, phone, email_confirmed_at)
         values ($1, $2, $3, now())
         returning id, email, phone, created_at`,
        [normalized, hash, phone ?? null],
      );
      return mapUser(row);
    });
  },

  async signInWithPassword({ email, password }) {
    const normalized = email.trim().toLowerCase();
    return asService(async (db) => {
      const row = await db.one(
        "select id, email, phone, created_at, encrypted_password from auth.users where email = $1",
        [normalized],
      );
      if (!row) return null;
      const ok = await bcrypt.compare(password, row.encrypted_password);
      return ok ? mapUser(row) : null;
    });
  },

  async getUserById(id) {
    return asService(async (db) => {
      const row = await db.one(
        "select id, email, phone, created_at from auth.users where id = $1",
        [id],
      );
      return row ? mapUser(row) : null;
    });
  },

  async getUserByEmail(email) {
    return asService(async (db) => {
      const row = await db.one(
        "select id, email, phone, created_at from auth.users where email = $1",
        [email.trim().toLowerCase()],
      );
      return row ? mapUser(row) : null;
    });
  },

  async createRecoveryToken(email) {
    return asService(async (db) => {
      const user = await db.one("select id from auth.users where email = $1", [
        email.trim().toLowerCase(),
      ]);
      if (!user) return null; // do not disclose whether the address exists
      const token = randomUUID();
      await db.query(
        `insert into auth.recovery_tokens (token, user_id, expires_at)
         values ($1, $2, now() + interval '1 hour')`,
        [token, user.id],
      );
      return token;
    });
  },

  async consumeRecoveryToken(token, newPassword) {
    const hash = await bcrypt.hash(newPassword, ROUNDS);
    return asService(async (db) => {
      const row = await db.one(
        `select user_id from auth.recovery_tokens
          where token = $1 and used_at is null and expires_at > now()`,
        [token],
      );
      if (!row) return false;
      await db.query("update auth.users set encrypted_password = $1, updated_at = now() where id = $2", [
        hash,
        row.user_id,
      ]);
      await db.query("update auth.recovery_tokens set used_at = now() where token = $1", [token]);
      return true;
    });
  },
};
