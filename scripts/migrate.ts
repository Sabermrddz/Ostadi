import { config } from "dotenv";
config({ path: ".env.local" });
config({ path: ".env" });

import { Client } from "pg";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pgConfig } from "./db-config";


/**
 * Applies supabase/local-shim.sql (local only) then every migration in order.
 * On Supabase Cloud you run the same files with `supabase db push` — skip the shim.
 */
async function main() {
  const admin = process.env.ADMIN_DATABASE_URL;
  if (!admin) throw new Error("ADMIN_DATABASE_URL is required");

  const client = new Client(pgConfig(admin));
  await client.connect();

  const root = path.join(process.cwd(), "supabase");
  const applyShim = process.env.SKIP_SHIM !== "1";

  if (applyShim) {
    const shim = await readFile(path.join(root, "local-shim.sql"), "utf8");
    await client.query(shim);
    console.log("✔ local-shim.sql");
  }

  const dir = path.join(root, "migrations");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();
  for (const f of files) {
    const sql = await readFile(path.join(dir, f), "utf8");
    try {
      await client.query(sql);
      console.log(`✔ ${f}`);
    } catch (err) {
      console.error(`✘ ${f}`);
      throw err;
    }
  }

  await client.end();
  console.log("\nMigrations applied.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
