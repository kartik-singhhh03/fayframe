/**
 * Inspect sponsor_public_active + underlying grants/RLS (no secrets printed).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { Client } = require("pg");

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

async function q(sql, params = []) {
  return (await c.query(sql, params)).rows;
}

const version = (await q("SHOW server_version"))[0];
const view = await q(`
  SELECT
    n.nspname AS schema,
    c.relname AS name,
    c.relkind,
    pg_get_userbyid(c.relowner) AS owner,
    c.reloptions,
    pg_get_viewdef(c.oid, true) AS definition
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public' AND c.relname = 'sponsor_public_active'
`);

const viewGrants = await q(`
  SELECT grantee, privilege_type
  FROM information_schema.role_table_grants
  WHERE table_schema = 'public' AND table_name = 'sponsor_public_active'
  ORDER BY 1, 2
`);

const appsCols = await q(`
  SELECT grantee, privilege_type, column_name
  FROM information_schema.column_privileges
  WHERE table_schema = 'public'
    AND table_name = 'sponsor_applications'
    AND grantee IN ('anon', 'authenticated', 'public')
  ORDER BY 1, 2, 3
`);

const appsTable = await q(`
  SELECT grantee, privilege_type
  FROM information_schema.table_privileges
  WHERE table_schema = 'public'
    AND table_name = 'sponsor_applications'
    AND grantee IN ('anon', 'authenticated', 'public')
  ORDER BY 1, 2
`);

const slotsTable = await q(`
  SELECT grantee, privilege_type
  FROM information_schema.table_privileges
  WHERE table_schema = 'public'
    AND table_name = 'sponsor_slots'
    AND grantee IN ('anon', 'authenticated', 'public')
  ORDER BY 1, 2
`);

const rls = await q(`
  SELECT c.relname, c.relrowsecurity AS rls, c.relforcerowsecurity AS force_rls
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN ('sponsor_applications', 'sponsor_slots', 'sponsor_subscriptions', 'sponsor_payments')
  ORDER BY 1
`);

const policies = await q(`
  SELECT
    c.relname AS table,
    p.polname,
    p.polcmd,
    p.polroles::regrole[]::text AS roles,
    pg_get_expr(p.polqual, p.polrelid) AS using_expr,
    pg_get_expr(p.polwithcheck, p.polrelid) AS with_check
  FROM pg_policy p
  JOIN pg_class c ON c.oid = p.polrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN ('sponsor_applications', 'sponsor_slots')
  ORDER BY 1, 2
`);

console.log(
  JSON.stringify(
    {
      version,
      view,
      viewGrants,
      appsCols,
      appsTable,
      slotsTable,
      rls,
      policies,
    },
    null,
    2
  )
);

await c.end();
