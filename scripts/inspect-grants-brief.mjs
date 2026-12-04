import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const { Client } = createRequire(import.meta.url)("pg");
const env = {};
for (const line of fs.readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}
const c = new Client({
  connectionString: env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
await c.connect();
const q = async (sql) => (await c.query(sql)).rows;
console.log(
  JSON.stringify(
    {
      slots_anon_cols: await q(`
        SELECT column_name, privilege_type
        FROM information_schema.column_privileges
        WHERE table_schema='public' AND table_name='sponsor_slots' AND grantee='anon'
        ORDER BY 1`),
      pay_grants: await q(`
        SELECT grantee, privilege_type FROM information_schema.table_privileges
        WHERE table_schema='public' AND table_name='sponsor_payments'
          AND grantee IN ('anon','authenticated')`),
      sub_grants: await q(`
        SELECT grantee, privilege_type FROM information_schema.table_privileges
        WHERE table_schema='public' AND table_name='sponsor_subscriptions'
          AND grantee IN ('anon','authenticated')`),
      view_grants: await q(`
        SELECT grantee, privilege_type FROM information_schema.table_privileges
        WHERE table_schema='public' AND table_name='sponsor_public_active'
          AND grantee IN ('anon','authenticated')`),
    },
    null,
    2
  )
);
await c.end();
