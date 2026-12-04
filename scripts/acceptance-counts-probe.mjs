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

const users = (await c.query("select count(*)::int as n from auth.users")).rows[0].n;
const profiles = (await c.query("select count(*)::int as n from public.profiles")).rows[0].n;
const apps = (
  await c.query(`
    select count(*)::int as n,
           count(*) filter (where application_status = 'active')::int as active
    from public.sponsor_applications
  `)
).rows[0];

let subscriptions = "n/a";
try {
  subscriptions = (await c.query("select count(*)::int as n from public.subscriptions")).rows[0].n;
} catch (e) {
  subscriptions = e.message;
}

let sponsorSubs = "n/a";
try {
  sponsorSubs = (
    await c.query("select count(*)::int as n from public.sponsor_subscriptions")
  ).rows[0].n;
} catch (e) {
  sponsorSubs = e.message;
}

const rls = (
  await c.query("select relrowsecurity from pg_class where oid = 'public.profiles'::regclass")
).rows[0];
const trig = (
  await c.query(`
    select tgname from pg_trigger
    where tgrelid = 'public.profiles'::regclass and not tgisinternal
  `)
).rows.map((t) => t.tgname);

const mig = (
  await c.query("select id from public._fayframe_migrations order by applied_at")
).rows.map((r) => r.id);

console.log(
  JSON.stringify(
    {
      authUsers: users,
      profiles,
      sponsorApps: apps,
      subscriptions,
      sponsorSubs,
      profilesRls: rls,
      profileTriggers: trig,
      migrations: mig,
    },
    null,
    2
  )
);

await c.end();
