import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnv() {
  const raw = readFileSync(join(root, ".env.local"));
  const text =
    raw[1] === 0 ? raw.toString("utf16le") : raw.toString("utf8");
  const map = new Map();
  for (const line of text.split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i > 0) map.set(line.slice(0, i).trim(), line.slice(i + 1));
  }
  return map;
}

const env = loadEnv();
const url = env.get("DIRECT_URL") || env.get("DATABASE_URL");
if (!url) {
  console.error("Missing DIRECT_URL");
  process.exit(1);
}

const sql = readFileSync(
  join(root, "supabase/migrations/20261205_00_promo_campaigns.sql"),
  "utf8"
);

const client = new pg.Client({
  connectionString: url,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
await client.query(sql);
const r = await client.query(
  "select to_regclass('public.promo_campaigns') as t"
);
console.log("apply-promo-campaigns-migration:", r.rows[0].t);
await client.end();
