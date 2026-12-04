import fs from "node:fs";
import { Client } from "pg";

const env = {};
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const i = t.indexOf("=");
  if (i > 0) env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
}

const sql = fs.readFileSync(
  "supabase/migrations/20261204_12_house_promotions_activity.sql",
  "utf8"
);

const client = new Client({
  connectionString: env.DIRECT_URL || env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

await client.connect();
try {
  await client.query(sql);
  console.log("MIGRATION_OK");
  const r = await client.query(
    "select to_regclass('public.house_promotions') as t, to_regclass('public.app_settings') as s"
  );
  console.log(r.rows[0]);
  const m = await client.query(
    "select value from app_settings where key='activity_display_mode'"
  );
  console.log("mode", m.rows[0]);
} catch (e) {
  console.error("MIGRATION_FAIL", e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
