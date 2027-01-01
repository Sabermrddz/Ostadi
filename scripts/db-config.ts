/** Shared pg connection options: local Postgres has no SSL, hosted Supabase requires it. */
export function pgConfig(connectionString: string | undefined) {
  if (!connectionString) throw new Error("Database connection string is required");
  let ssl: false | { rejectUnauthorized: false } = { rejectUnauthorized: false };
  try {
    const url = new URL(connectionString);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1" || url.hostname === "::1";
    if (local || url.searchParams.get("sslmode") === "disable") ssl = false;
  } catch {
    // Keep SSL for remote URLs that cannot be parsed.
  }
  return { connectionString, ssl };
}
