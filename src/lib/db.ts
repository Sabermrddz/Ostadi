import { Pool, type PoolClient } from "pg";

/**
 * Request-scoped database access that reproduces PostgREST semantics.
 *
 * The pool logs in as `authenticator`, which owns nothing and can read nothing.
 * Every request opens a transaction and does:
 *
 *     SET LOCAL ROLE <anon | authenticated | service_role>;
 *     SET LOCAL request.jwt.claims = '{"sub": "...", "role": "..."}';
 *
 * which is exactly what Supabase does before running your query. Result: the
 * RLS policies in supabase/migrations/0003_rls.sql are genuinely enforced here,
 * not simulated in application code. Swapping this file for @supabase/supabase-js
 * requires no changes anywhere else.
 */

export type DbRole = "anon" | "authenticated" | "service_role";

declare global {
  // eslint-disable-next-line no-var
  var __ostadiPool: Pool | undefined;
}

/** Local Postgres does not speak SSL; hosted Supabase does. */
function sslConfig(connectionString: string): false | { rejectUnauthorized: false } {
  try {
    const url = new URL(connectionString);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1";
    if (local || url.searchParams.get("sslmode") === "disable") return false;
  } catch {
    // Fall through to SSL for malformed/remote URLs.
  }
  // Supabase requires SSL. rejectUnauthorized:false keeps dev working behind
  // corporate proxies / self-signed certificate chains.
  return { rejectUnauthorized: false };
}

function getPool(): Pool {
  if (!global.__ostadiPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        "DATABASE_URL is not set. Copy .env.example to .env and fill in your Supabase pooler URL.",
      );
    }
    global.__ostadiPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ssl: sslConfig(connectionString),
    });
    // Surface pool-level errors instead of crashing with an unhandled event.
    global.__ostadiPool.on("error", (err) => {
      console.error("[db] idle pool error:", (err as Error)?.message ?? err);
    });
  }
  return global.__ostadiPool;
}

export interface DbContext {
  role: DbRole;
  userId: string | null;
  query<T = any>(text: string, params?: unknown[]): Promise<T[]>;
  one<T = any>(text: string, params?: unknown[]): Promise<T | null>;
}

function makeContext(client: PoolClient, role: DbRole, userId: string | null): DbContext {
  return {
    role,
    userId,
    async query<T>(text: string, params: unknown[] = []) {
      const res = await client.query(text, params as any[]);
      return res.rows as T[];
    },
    async one<T>(text: string, params: unknown[] = []) {
      const res = await client.query(text, params as any[]);
      return (res.rows[0] as T) ?? null;
    },
  };
}

export async function withDb<T>(
  role: DbRole,
  userId: string | null,
  fn: (db: DbContext) => Promise<T>,
): Promise<T> {
  let client;
  try {
    client = await getPool().connect();
  } catch (err) {
    throw friendlyDbError(err);
  }
  try {
    await client.query("BEGIN");
    await client.query(`SET LOCAL ROLE ${role}`); // role names are a fixed union, never user input
    const claims = JSON.stringify({ sub: userId ?? null, role });
    await client.query("SELECT set_config('request.jwt.claims', $1, true)", [claims]);
    const result = await fn(makeContext(client, role, userId));
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Marketplace / visitor reads. Sees only verified + public data. */
export const asAnon = <T>(fn: (db: DbContext) => Promise<T>) => withDb("anon", null, fn);

/** A signed-in teacher or admin. RLS scopes everything to their own rows. */
export const asUser = <T>(userId: string, fn: (db: DbContext) => Promise<T>) =>
  withDb("authenticated", userId, fn);

/**
 * Bypasses RLS. Allowed only for: signup bootstrap, cron sweeps, and the
 * (future) payment webhook. Never call this from a route that takes
 * user-controlled filters.
 */
export const asService = <T>(fn: (db: DbContext) => Promise<T>) =>
  withDb("service_role", null, fn);

/** Postgres error → stable application error code. */
export function dbErrorCode(err: unknown): string | null {
  const message = (err as { message?: string })?.message ?? "";
  const match = message.match(/^([A-Z_]+):/);
  if (match) return match[1];
  const code = (err as { code?: string })?.code;
  if (code === "23505") return "DUPLICATE";
  if (code === "23503") return "FOREIGN_KEY";
  if (code === "23514") return "CHECK_VIOLATION";
  if (code === "42501") return "FORBIDDEN";
  return null;
}

/**
 * Wrap low-level connection failures (DNS, timeout, refused) in an error
 * that tells the developer what to check. Query errors pass through
 * untouched so RLS / constraint handling keeps working.
 */
function friendlyDbError(err: unknown): Error {
  const code = (err as { code?: string })?.code;
  const hostname = (() => {
    try {
      return new URL(process.env.DATABASE_URL ?? "").hostname || "unknown host";
    } catch {
      return "unknown host";
    }
  })();
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
    const e = new Error(
      `[db] Cannot resolve ${hostname} (${code}). Check your internet connection, DNS, or VPN/proxy, then verify DATABASE_URL in .env. Original: ${(err as Error)?.message}`,
    );
    (e as { code?: string }).code = code;
    (e as { cause?: unknown }).cause = err;
    return e;
  }
  if (code === "ETIMEDOUT" || code === "ECONNREFUSED" || code === "ENETUNREACH") {
    const e = new Error(
      `[db] Cannot reach ${hostname} (${code}). Is the Supabase project paused? Check DATABASE_URL port (pooler: 6543 transaction / 5432 session) and firewall. Original: ${(err as Error)?.message}`,
    );
    (e as { code?: string }).code = code;
    (e as { cause?: unknown }).cause = err;
    return e;
  }
  return err as Error;
}
