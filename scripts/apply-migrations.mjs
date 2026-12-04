/**
 * Apply supabase/migrations/*.sql in filename order using DATABASE_URL from .env.local
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

function loadEnvLocal() {
  const p = path.join(root, ".env.local");
  const map = {};
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) map[m[1]] = m[2];
  }
  return map;
}

async function main() {
  const env = loadEnvLocal();
  const databaseUrl = env.DATABASE_URL || env.DIRECT_URL;
  if (!databaseUrl) {
    console.error("Missing DATABASE_URL in .env.local");
    process.exit(1);
  }

  const require = createRequire(import.meta.url);
  let pg;
  try {
    pg = require("pg");
  } catch {
    console.error("Installing pg…");
    const { execSync } = await import("child_process");
    execSync("npm install pg --no-save", { cwd: root, stdio: "inherit" });
    pg = require("pg");
  }

  const dir = path.join(root, "supabase", "migrations");
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const client = new pg.Client({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  await client.connect();
  console.log("Connected. Applying", files.length, "migrations…");

  await client.query(`
    CREATE TABLE IF NOT EXISTS public._fayframe_migrations (
      id text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    );
  `);

  for (const file of files) {
    const { rows } = await client.query(
      "SELECT 1 FROM public._fayframe_migrations WHERE id = $1",
      [file]
    );
    if (rows.length) {
      console.log("skip", file);
      continue;
    }
    const sql = fs.readFileSync(path.join(dir, file), "utf8");
    console.log("apply", file);
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO public._fayframe_migrations (id) VALUES ($1)",
        [file]
      );
      await client.query("COMMIT");
      console.log("ok", file);
    } catch (e) {
      await client.query("ROLLBACK");
      console.error("FAIL", file, e.message);
      await client.end();
      process.exit(1);
    }
  }

  await client.end();
  console.log("Migrations complete.");
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
