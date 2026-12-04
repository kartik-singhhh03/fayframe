/**
 * Diagnose anon access to sponsor_public_active / underlying grants.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const require = createRequire(import.meta.url);
const { Client } = require("pg");

function loadEnv() {
  const map = {};
  for (const line of fs.readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) map[m[1]] = m[2];
  }
  return map;
}

const env = loadEnv();
const c = new Client({
  connectionString: env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

await c.connect();

async function q(sql) {
  return (await c.query(sql)).rows;
}

console.log(
  "policies",
  JSON.stringify(
    await q(`
      SELECT polname,
             polroles::regrole[]::text AS roles,
             pg_get_expr(polqual, polrelid) AS using_expr
      FROM pg_policy
      WHERE polrelid = 'public.sponsor_applications'::regclass
    `),
    null,
    2
  )
);

console.log(
  "anon_column_grants",
  JSON.stringify(
    await q(`
      SELECT privilege_type, column_name
      FROM information_schema.column_privileges
      WHERE table_schema = 'public'
        AND table_name = 'sponsor_applications'
        AND grantee = 'anon'
      ORDER BY 1, 2
    `),
    null,
    2
  )
);

console.log(
  "apps_table_grants",
  JSON.stringify(
    await q(`
      SELECT grantee, privilege_type
      FROM information_schema.table_privileges
      WHERE table_schema = 'public'
        AND table_name = 'sponsor_applications'
        AND grantee IN ('anon', 'authenticated', 'public')
    `),
    null,
    2
  )
);

console.log(
  "slots_table_grants",
  JSON.stringify(
    await q(`
      SELECT grantee, privilege_type
      FROM information_schema.table_privileges
      WHERE table_schema = 'public'
        AND table_name = 'sponsor_slots'
        AND grantee IN ('anon', 'authenticated', 'public')
    `),
    null,
    2
  )
);

console.log(
  "slots_policies",
  JSON.stringify(
    await q(`
      SELECT polname, pg_get_expr(polqual, polrelid) AS using_expr
      FROM pg_policy
      WHERE polrelid = 'public.sponsor_slots'::regclass
    `),
    null,
    2
  )
);

for (const label of ["view", "apps", "slots"]) {
  const sql =
    label === "view"
      ? "SELECT id, brand_name FROM public.sponsor_public_active LIMIT 1"
      : label === "apps"
        ? "SELECT id FROM public.sponsor_applications WHERE application_status = 'active' LIMIT 1"
        : "SELECT id FROM public.sponsor_slots LIMIT 1";
  try {
    await c.query("BEGIN");
    await c.query("SET LOCAL ROLE anon");
    const r = await c.query(sql);
    console.log(`anon_${label}_ok`, r.rows);
    await c.query("COMMIT");
  } catch (e) {
    console.log(`anon_${label}_err`, e.message);
    try {
      await c.query("ROLLBACK");
    } catch {
      /* ignore */
    }
  }
}

await c.end();
