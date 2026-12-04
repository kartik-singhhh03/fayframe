/**
 * One-shot local env writer. Do not commit real secrets.
 * Usage: node scripts/write-local-env.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const envPath = path.join(root, ".env.local");

const password = process.env.FAYFRAME_DB_PASSWORD;
const url = process.env.FAYFRAME_SUPABASE_URL;
const publishable = process.env.FAYFRAME_SUPABASE_PUBLISHABLE_KEY;

if (!password || !url || !publishable) {
  console.error(
    "Set FAYFRAME_DB_PASSWORD, FAYFRAME_SUPABASE_URL, FAYFRAME_SUPABASE_PUBLISHABLE_KEY"
  );
  process.exit(1);
}

const encoded = encodeURIComponent(password);
const ref = new URL(url).hostname.split(".")[0];
const databaseUrl = `postgresql://postgres:${encoded}@db.${ref}.supabase.co:5432/postgres`;

let existing = "";
try {
  existing = fs.readFileSync(envPath, "utf8");
} catch {
  /* empty */
}

const map = new Map();
for (const line of existing.split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) map.set(m[1], m[2]);
}

map.set(
  "APP_BASE_URL",
  map.get("APP_BASE_URL") ||
    map.get("NEXT_PUBLIC_SITE_URL") ||
    "http://localhost:3010"
);
map.set(
  "NEXT_PUBLIC_SITE_URL",
  map.get("NEXT_PUBLIC_SITE_URL") || "http://localhost:3010"
);
map.set(
  "NEXT_PUBLIC_APP_URL",
  map.get("NEXT_PUBLIC_APP_URL") || "http://localhost:3010"
);
map.set(
  "NEXT_PUBLIC_LOCAL_EDITOR",
  map.get("NEXT_PUBLIC_LOCAL_EDITOR") || "false"
);
map.set("NEXT_PUBLIC_SUPABASE_URL", url);
map.set("NEXT_PUBLIC_SUPABASE_ANON_KEY", publishable);
map.set("DATABASE_URL", databaseUrl);
map.set("DIRECT_URL", databaseUrl);

const order = [
  "APP_BASE_URL",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_LOCAL_EDITOR",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "DATABASE_URL",
  "DIRECT_URL",
  "DODO_PAYMENTS_API_KEY",
  "DODO_PAYMENTS_WEBHOOK_KEY",
  "DODO_PAYMENTS_ENVIRONMENT",
  "DODO_PAYMENTS_RETURN_URL",
  "DODO_PRODUCT_ID_PRO_MONTHLY",
  "DODO_PRODUCT_ID_PRO_YEARLY",
  "DODO_LIVE_CHECKOUT_ENABLED",
  "DODO_SPONSOR_PRODUCT_ID",
  "DODO_SPONSOR_LAUNCH_DISCOUNT_CODE",
  "DODO_SPONSOR_LIVE_ENABLED",
  "SPONSOR_ADMIN_EMAILS",
  "SPONSOR_STORAGE_BUCKET_PRIVATE",
  "SPONSOR_STORAGE_BUCKET_PUBLIC",
  "RESEND_API_KEY",
  "SPONSOR_MAIL_FROM",
  "NEXT_PUBLIC_ADSENSE_ENABLED",
  "NEXT_PUBLIC_ADSENSE_CLIENT",
  "NEXT_PUBLIC_ADSENSE_ACCOUNT",
  "NEXT_PUBLIC_ADSENSE_SLOT",
  "NEXT_PUBLIC_ADSENSE_CMP_READY",
];

const lines = ["# Local secrets — never commit", ""];
const seen = new Set();
for (const k of order) {
  if (map.has(k)) {
    lines.push(`${k}=${map.get(k)}`);
    seen.add(k);
  }
}
for (const [k, v] of map) {
  if (!seen.has(k)) lines.push(`${k}=${v}`);
}

fs.writeFileSync(envPath, lines.join("\n") + "\n");
console.log("Updated .env.local with keys:", [...map.keys()].join(", "));
