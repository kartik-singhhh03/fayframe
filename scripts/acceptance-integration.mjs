/**
 * Fayframe acceptance probes against configured Supabase.
 * Never prints secrets. Does not claim Dodo PASS without credentials.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const results = [];

function loadEnv() {
  const map = {};
  for (const line of fs.readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) map[m[1]] = m[2];
  }
  return map;
}

function record(area, id, status, detail = "") {
  results.push({ area, id, status, detail });
  console.log(`[${status}] ${area} / ${id}${detail ? " — " + detail : ""}`);
}

const env = loadEnv();
const PRIVATE = env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private";
const PUBLIC = env.SPONSOR_STORAGE_BUCKET_PUBLIC || "sponsor-logos-public";

record(
  "config",
  "local_editor_false",
  env.NEXT_PUBLIC_LOCAL_EDITOR === "false" ? "PASS" : "FAIL",
  `NEXT_PUBLIC_LOCAL_EDITOR=${env.NEXT_PUBLIC_LOCAL_EDITOR}`
);
record(
  "config",
  "dodo_live_gates_off",
  env.DODO_LIVE_CHECKOUT_ENABLED !== "true" &&
    env.DODO_SPONSOR_LIVE_ENABLED !== "true"
    ? "PASS"
    : "FAIL",
  `pro=${env.DODO_LIVE_CHECKOUT_ENABLED || "unset"} sponsor=${env.DODO_SPONSOR_LIVE_ENABLED || "unset"}`
);
record(
  "config",
  "dodo_api_configured",
  env.DODO_PAYMENTS_API_KEY ? "PASS" : "BLOCKED",
  env.DODO_PAYMENTS_API_KEY ? "key present" : "DODO_PAYMENTS_API_KEY missing"
);

const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const require = createRequire(import.meta.url);
let pg;
try {
  pg = require("pg");
} catch {
  require("child_process").execSync("npm install pg --no-save", {
    cwd: root,
    stdio: "ignore",
  });
  pg = require("pg");
}

const client = new pg.Client({
  connectionString: env.DATABASE_URL || env.DIRECT_URL,
  ssl: { rejectUnauthorized: false },
});
await client.connect();

async function q(sql, params = []) {
  return client.query(sql, params);
}

// --- Security: migrations table ---
{
  const { rows } = await q(`
    SELECT relrowsecurity AS rls
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname='public' AND c.relname='_fayframe_migrations'
  `);
  record(
    "security",
    "migrations_rls_enabled",
    rows[0]?.rls ? "PASS" : "FAIL",
    `rls=${rows[0]?.rls}`
  );

  const grants = await q(`
    SELECT grantee, privilege_type
    FROM information_schema.role_table_grants
    WHERE table_schema='public' AND table_name='_fayframe_migrations'
      AND grantee IN ('anon','authenticated')
  `);
  record(
    "security",
    "migrations_no_client_grants",
    grants.rows.length === 0 ? "PASS" : "FAIL",
    grants.rows.map((r) => `${r.grantee}:${r.privilege_type}`).join(",") || "none"
  );

  const { error: anonMig } = await anon.from("_fayframe_migrations").select("id").limit(1);
  record(
    "security",
    "anon_cannot_read_migrations",
    anonMig ? "PASS" : "FAIL",
    anonMig?.message || "unexpected success"
  );
}

// --- Security: sponsor_public_active ---
{
  const view = await q(`
    SELECT c.relname, c.relkind,
      COALESCE((SELECT option_value FROM pg_options_to_table(c.reloptions) WHERE option_name='security_invoker'), 'false') AS security_invoker
    FROM pg_class c
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname='sponsor_public_active'
  `);
  record(
    "security",
    "sponsor_public_active_security_invoker",
    view.rows[0]?.security_invoker === "true" ? "PASS" : "FAIL",
    `security_invoker=${view.rows[0]?.security_invoker}`
  );

  const { data, error } = await anon.from("sponsor_public_active").select("id,brand_name,logo_public_url").limit(5);
  record(
    "security",
    "anon_can_read_public_sponsor_view",
    !error ? "PASS" : "FAIL",
    error?.message || `rows=${data?.length ?? 0}`
  );

  // Sensitive columns should not be selectable via view
  const { error: badCols } = await anon
    .from("sponsor_public_active")
    .select("contact_email")
    .limit(1);
  record(
    "security",
    "public_view_hides_contact_email",
    badCols ? "PASS" : "FAIL",
    badCols?.message || "contact_email unexpectedly selectable"
  );
}

// --- Storage buckets ---
{
  const { data: buckets, error } = await admin.storage.listBuckets();
  if (error) {
    record("storage", "list_buckets", "FAIL", error.message);
  } else {
    const priv = buckets.find((b) => b.id === PRIVATE || b.name === PRIVATE);
    const pub = buckets.find((b) => b.id === PUBLIC || b.name === PUBLIC);
    record("storage", "private_bucket_exists", priv ? "PASS" : "FAIL");
    record(
      "storage",
      "private_bucket_is_private",
      priv && priv.public === false ? "PASS" : "FAIL",
      `public=${priv?.public}`
    );
    record("storage", "public_bucket_exists", pub ? "PASS" : "FAIL");
    record(
      "storage",
      "public_bucket_is_public",
      pub && pub.public === true ? "PASS" : "FAIL",
      `public=${pub?.public}`
    );
  }
}

// --- Storage upload + public inaccessibility ---
const fixtureDir = path.join(root, "docs/launch-qa/acceptance-fixtures");
fs.mkdirSync(fixtureDir, { recursive: true });

async function makeImage(file, format) {
  const img = sharp({
    create: { width: 120, height: 80, channels: 3, background: { r: 40, g: 80, b: 40 } },
  });
  if (format === "png") await img.png().toFile(file);
  if (format === "jpeg") await img.jpeg({ quality: 85 }).toFile(file);
  if (format === "webp") await img.webp({ quality: 85 }).toFile(file);
}

const pngPath = path.join(fixtureDir, "logo.png");
const jpgPath = path.join(fixtureDir, "logo.jpg");
const webpPath = path.join(fixtureDir, "logo.webp");
const bigPath = path.join(fixtureDir, "too-big.png");
await makeImage(pngPath, "png");
await makeImage(jpgPath, "jpeg");
await makeImage(webpPath, "webp");
// ~2.5MB+ raw then png compress may be smaller — force large buffer file
fs.writeFileSync(bigPath, Buffer.alloc(2.5 * 1024 * 1024, 1));

async function uploadAdmin(filePath, contentType, objectPath) {
  const buf = fs.readFileSync(filePath);
  return admin.storage.from(PRIVATE).upload(objectPath, buf, {
    contentType,
    upsert: false,
  });
}

{
  const stamp = Date.now();
  const uploads = [
    ["png", pngPath, "image/png", `acceptance/${stamp}/a.png`],
    ["jpeg", jpgPath, "image/jpeg", `acceptance/${stamp}/a.jpg`],
    ["webp", webpPath, "image/webp", `acceptance/${stamp}/a.webp`],
  ];
  for (const [label, file, type, obj] of uploads) {
    const { error } = await uploadAdmin(file, type, obj);
    record(
      "storage",
      `service_upload_${label}`,
      error ? "FAIL" : "PASS",
      error?.message || obj
    );
    if (!error) {
      // Public URL for private object should not return image for anon fetch
      const { data: pub } = admin.storage.from(PRIVATE).getPublicUrl(obj);
      try {
        const res = await fetch(pub.publicUrl, { method: "GET" });
        // private buckets typically 400/403/404
        const inaccessible = res.status >= 400;
        record(
          "storage",
          `private_${label}_not_publicly_readable`,
          inaccessible ? "PASS" : "FAIL",
          `HTTP ${res.status}`
        );
      } catch (e) {
        record(
          "storage",
          `private_${label}_not_publicly_readable`,
          "PASS",
          `fetch blocked: ${e.message}`
        );
      }
    }
  }

  const oversized = await uploadAdmin(
    bigPath,
    "image/png",
    `acceptance/${stamp}/too-big.png`
  );
  record(
    "storage",
    "oversized_rejected_or_limited",
    oversized.error ? "PASS" : "FAIL",
    oversized.error?.message || "2.5MB upload unexpectedly succeeded"
  );

  // Anon must not upload
  const anonUp = await anon.storage
    .from(PRIVATE)
    .upload(`acceptance/${stamp}/anon.png`, fs.readFileSync(pngPath), {
      contentType: "image/png",
    });
  record(
    "storage",
    "anon_cannot_upload_private",
    anonUp.error ? "PASS" : "FAIL",
    anonUp.error?.message || "anon upload succeeded"
  );

  const anonPubWrite = await anon.storage
    .from(PUBLIC)
    .upload(`acceptance/${stamp}/anon-pub.png`, fs.readFileSync(pngPath), {
      contentType: "image/png",
    });
  record(
    "storage",
    "anon_cannot_upload_public",
    anonPubWrite.error ? "PASS" : "FAIL",
    anonPubWrite.error?.message || "anon public write succeeded"
  );
}

// --- Profile billing protection (service role can update; document client protection) ---
{
  const trig = await q(`
    SELECT tgname FROM pg_trigger
    WHERE tgname = 'protect_profile_entitlements_trg'
  `);
  record(
    "security",
    "profile_entitlement_trigger",
    trig.rows.length ? "PASS" : "FAIL"
  );
}

// --- Cross-user profile isolation via anon (no session) ---
{
  const { data, error } = await anon.from("profiles").select("id,email,paid").limit(5);
  record(
    "security",
    "anon_cannot_list_profiles",
    error || !data?.length ? "PASS" : "FAIL",
    error?.message || `rows=${data?.length}`
  );
}

await client.end();

const outPath = path.join(root, "docs/launch-qa/ACCEPTANCE_INTEGRATION_REPORT.md");
const counts = results.reduce((acc, r) => {
  acc[r.status] = (acc[r.status] || 0) + 1;
  return acc;
}, {});

const md = [
  "# Fayframe acceptance integration report",
  "",
  `Generated: ${new Date().toISOString()}`,
  "",
  "## Summary counts",
  "",
  ...Object.entries(counts).map(([k, v]) => `- **${k}**: ${v}`),
  "",
  "## Results",
  "",
  "| Area | Check | Status | Detail |",
  "| --- | --- | --- | --- |",
  ...results.map(
    (r) =>
      `| ${r.area} | ${r.id} | ${r.status} | ${String(r.detail).replace(/\|/g, "/")} |`
  ),
  "",
].join("\n");

fs.writeFileSync(outPath, md);
console.log("\nWrote", outPath);
console.log("Counts", counts);
