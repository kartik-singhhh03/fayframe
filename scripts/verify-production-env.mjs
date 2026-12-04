/**
 * Validate .env.vercel.production for Vercel Production import safety.
 * Never prints secret values.
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const target =
  process.env.VERIFY_ENV_FILE || join(root, ".env.vercel.production");

const REQUIRED = [
  "APP_BASE_URL",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_LOCAL_EDITOR",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "DODO_PAYMENTS_ENVIRONMENT",
  "DODO_LIVE_CHECKOUT_ENABLED",
  "DODO_SPONSOR_LIVE_ENABLED",
  "DODO_PAYMENTS_RETURN_URL",
  "SPONSOR_STORAGE_BUCKET_PRIVATE",
  "SPONSOR_STORAGE_BUCKET_PUBLIC",
  "CRON_SECRET",
  "NEXT_PUBLIC_ADSENSE_ENABLED",
  "NEXT_PUBLIC_ADSENSE_CMP_READY",
];

/** Required before calling the file READY FOR IMPORT (payments may stay gated). */
const REQUIRED_FOR_READY = [
  ...REQUIRED,
  "SPONSOR_ADMIN_EMAILS",
  "RESEND_API_KEY",
  "SPONSOR_MAIL_FROM",
  "PRESENCE_COOKIE_SECRET",
];

const SECRET_KEYS = new Set([
  "SUPABASE_SERVICE_ROLE_KEY",
  "DATABASE_URL",
  "DIRECT_URL",
  "DODO_PAYMENTS_API_KEY",
  "DODO_PAYMENTS_WEBHOOK_KEY",
  "RESEND_API_KEY",
  "CRON_SECRET",
  "PRESENCE_COOKIE_SECRET",
]);

function readText(path) {
  const raw = readFileSync(path);
  if (raw[0] === 0xff && raw[1] === 0xfe) {
    return raw.toString("utf16le").replace(/^\uFEFF/, "");
  }
  if (raw.length > 4 && raw[1] === 0 && raw[3] === 0 && raw[0] !== 0) {
    return raw.toString("utf16le");
  }
  return raw.toString("utf8").replace(/^\uFEFF/, "");
}

function parseEnv(text) {
  /** @type {Map<string, string>} */
  const map = new Map();
  /** @type {string[]} */
  const duplicates = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    const k = t.slice(0, i).trim();
    const v = t.slice(i + 1);
    if (map.has(k)) duplicates.push(k);
    map.set(k, v);
  }
  return { map, duplicates };
}

function isMissing(v) {
  const s = String(v ?? "").trim();
  return (
    !s ||
    /^__MISSING_/i.test(s) ||
    /YOUR_PROJECT|your_anon|your_service|xxxx|changeme|placeholder/i.test(s)
  );
}

function fail(msg, failures) {
  failures.push(msg);
}

if (!existsSync(target)) {
  console.error(`verify-production-env: FAIL — missing file ${target}`);
  process.exit(1);
}

const { map, duplicates } = parseEnv(readText(target));
/** @type {string[]} */
const failures = [];
/** @type {string[]} */
const warnings = [];

if (duplicates.length) {
  fail(`duplicate keys: ${[...new Set(duplicates)].join(", ")}`, failures);
}

for (const k of REQUIRED) {
  if (!map.has(k)) fail(`missing key: ${k}`, failures);
}

// Blank / placeholder required
for (const k of REQUIRED_FOR_READY) {
  if (!map.has(k) || isMissing(map.get(k))) {
    fail(`blank/unresolved required: ${k}`, failures);
  }
}

// Localhost ban
for (const [k, v] of map) {
  if (/localhost|127\.0\.0\.1/i.test(v)) {
    fail(`localhost URL in ${k}`, failures);
  }
}

// Canonical URLs
for (const k of ["APP_BASE_URL", "NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_APP_URL"]) {
  const v = (map.get(k) || "").replace(/\/$/, "");
  if (v !== "https://fayframe.com") {
    fail(`${k} must be https://fayframe.com`, failures);
  }
}

const returnUrl = map.get("DODO_PAYMENTS_RETURN_URL") || "";
if (!returnUrl.startsWith("https://fayframe.com/")) {
  fail("DODO_PAYMENTS_RETURN_URL must use https://fayframe.com origin", failures);
}

// Payment gates
if (map.get("DODO_LIVE_CHECKOUT_ENABLED") !== "false") {
  fail("DODO_LIVE_CHECKOUT_ENABLED must be false until live clearance", failures);
}
if (map.get("DODO_SPONSOR_LIVE_ENABLED") !== "false") {
  fail("DODO_SPONSOR_LIVE_ENABLED must be false until live clearance", failures);
}
if (map.get("DODO_PAYMENTS_ENVIRONMENT") === "live_mode") {
  // live_mode without gates is unsafe; even with gates, require live IDs
  if (map.get("DODO_LIVE_CHECKOUT_ENABLED") === "true") {
    fail("live_mode + live checkout enabled is blocked by this verifier", failures);
  } else {
    warnings.push(
      "DODO_PAYMENTS_ENVIRONMENT=live_mode while checkout gate is false — confirm intentional"
    );
  }
}

// AdSense disabled
if (map.get("NEXT_PUBLIC_ADSENSE_ENABLED") !== "false") {
  fail("NEXT_PUBLIC_ADSENSE_ENABLED must remain false until approved", failures);
}
if (map.get("NEXT_PUBLIC_ADSENSE_CMP_READY") === "true") {
  warnings.push("ADSENSE_CMP_READY=true — confirm CMP is actually integrated");
}
if (map.get("NEXT_PUBLIC_LOCAL_EDITOR") === "true") {
  fail("NEXT_PUBLIC_LOCAL_EDITOR must be false in production", failures);
}
if (map.has("NEXT_PUBLIC_PRESENCE_DEMO") && map.get("NEXT_PUBLIC_PRESENCE_DEMO")) {
  fail("NEXT_PUBLIC_PRESENCE_DEMO must not be set in production", failures);
}

// Secret exposure via NEXT_PUBLIC
for (const [k, v] of map) {
  if (!k.startsWith("NEXT_PUBLIC_")) continue;
  if (/SERVICE_ROLE|SECRET|PASSWORD|WEBHOOK|DATABASE|DIRECT_URL/i.test(k)) {
    fail(`secret-shaped key exposed as public: ${k}`, failures);
  }
  if (/service_role|sb_secret_|whsec_|sk_live|sk_test/i.test(v)) {
    fail(`possible secret value in public key: ${k}`, failures);
  }
}

// Dodo product/API placeholders when gates false are OK but mark incomplete
const dodoPlaceholders = [
  "DODO_PAYMENTS_API_KEY",
  "DODO_PAYMENTS_WEBHOOK_KEY",
  "DODO_PRODUCT_ID_PRO_MONTHLY",
  "DODO_PRODUCT_ID_PRO_YEARLY",
  "DODO_SPONSOR_PRODUCT_ID",
].filter((k) => isMissing(map.get(k)));

if (dodoPlaceholders.length) {
  warnings.push(
    `Dodo credentials unresolved (${dodoPlaceholders.length}) — expected until Live Mode is verified`
  );
}

// Optional but recommended
if (isMissing(map.get("DATABASE_URL"))) {
  warnings.push("DATABASE_URL unresolved (optional for serverless runtime)");
}
if (isMissing(map.get("SPONSOR_CONTACT_EMAIL"))) {
  warnings.push("SPONSOR_CONTACT_EMAIL empty (optional mailto)");
}

const resolvedRequired = REQUIRED_FOR_READY.filter(
  (k) => map.has(k) && !isMissing(map.get(k))
).length;
const missingSecrets = [...SECRET_KEYS].filter((k) => isMissing(map.get(k)));
const totalKeys = map.size;

const ready =
  failures.length === 0 &&
  dodoPlaceholders.length === 0 &&
  missingSecrets.filter((k) =>
    ["SUPABASE_SERVICE_ROLE_KEY", "RESEND_API_KEY", "CRON_SECRET", "PRESENCE_COOKIE_SECRET"].includes(
      k
    )
  ).length === 0;

// Soft-ready: app can deploy with payments gated and Dodo placeholders,
// but file is NOT READY FOR IMPORT as a complete production payment stack.
const softReady =
  failures.filter((f) => !f.includes("blank/unresolved required")).length === 0 &&
  map.get("DODO_LIVE_CHECKOUT_ENABLED") === "false" &&
  map.get("DODO_SPONSOR_LIVE_ENABLED") === "false" &&
  map.get("NEXT_PUBLIC_ADSENSE_ENABLED") === "false" &&
  (map.get("APP_BASE_URL") || "").replace(/\/$/, "") === "https://fayframe.com";

// Recheck: if failures include required blanks for core app (supabase etc), not soft ready
const coreMissing = [
  "APP_BASE_URL",
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SPONSOR_ADMIN_EMAILS",
  "RESEND_API_KEY",
  "CRON_SECRET",
  "PRESENCE_COOKIE_SECRET",
].filter((k) => isMissing(map.get(k)));

const importStatus =
  failures.length === 0 && coreMissing.length === 0
    ? dodoPlaceholders.length
      ? "NOT READY FOR IMPORT — core OK, Dodo Live credentials missing (gates false)"
      : "READY FOR IMPORT"
    : "NOT READY FOR IMPORT";

const report = {
  file: target.replace(root, ".").replace(/\\/g, "/"),
  totalKeys,
  requiredResolved: resolvedRequired,
  requiredTotal: REQUIRED_FOR_READY.length,
  duplicateKeys: [...new Set(duplicates)],
  failures,
  warnings,
  dodoPlaceholders,
  missingSecrets: missingSecrets.map((k) => k),
  coreMissing,
  paymentGatesFalse: {
    DODO_LIVE_CHECKOUT_ENABLED: map.get("DODO_LIVE_CHECKOUT_ENABLED"),
    DODO_SPONSOR_LIVE_ENABLED: map.get("DODO_SPONSOR_LIVE_ENABLED"),
    DODO_PAYMENTS_ENVIRONMENT: map.get("DODO_PAYMENTS_ENVIRONMENT"),
  },
  adsenseDisabled: map.get("NEXT_PUBLIC_ADSENSE_ENABLED") === "false",
  importStatus,
  ready: importStatus === "READY FOR IMPORT",
};

console.log(JSON.stringify(report, null, 2));

if (failures.length || coreMissing.length) {
  console.error("verify-production-env: FAIL");
  process.exit(1);
}

if (dodoPlaceholders.length) {
  console.error(
    "verify-production-env: FAIL (incomplete — Dodo Live placeholders remain)"
  );
  process.exit(1);
}

console.log("verify-production-env: PASS — READY FOR IMPORT");
process.exit(0);
