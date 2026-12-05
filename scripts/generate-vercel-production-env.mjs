/**
 * Build .env.vercel.production from .env.local + safe production defaults.
 * Never prints secret values. Does not copy Dodo Test Mode keys as live credentials.
 */
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PROD = "https://fayframe.com";
const MISSING = (name) => `__MISSING_${name}__`;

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
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i < 0) continue;
    map.set(t.slice(0, i).trim(), t.slice(i + 1));
  }
  return map;
}

function isPlaceholder(v) {
  return !v || !String(v).trim() || /__MISSING_|YOUR_|xxxx|changeme|placeholder/i.test(v);
}

function looksLocalhost(v) {
  return /localhost|127\.0\.0\.1/i.test(String(v || ""));
}

const local = existsSync(join(root, ".env.local"))
  ? parseEnv(readText(join(root, ".env.local")))
  : new Map();

const resolved = {
  supabaseUrl: local.get("NEXT_PUBLIC_SUPABASE_URL") || "",
  supabaseAnon: local.get("NEXT_PUBLIC_SUPABASE_ANON_KEY") || "",
  supabaseService: local.get("SUPABASE_SERVICE_ROLE_KEY") || "",
  databaseUrl: local.get("DATABASE_URL") || "",
  directUrl: local.get("DIRECT_URL") || "",
  resend: local.get("RESEND_API_KEY") || "",
  mailFrom: local.get("SPONSOR_MAIL_FROM") || "Fayframe <noreply@mail.fayframe.com>",
  adminEmails: local.get("SPONSOR_ADMIN_EMAILS") || "",
  contactEmail: local.get("SPONSOR_CONTACT_EMAIL") || "",
  bucketPrivate:
    local.get("SPONSOR_STORAGE_BUCKET_PRIVATE") || "sponsor-logos-private",
  bucketPublic:
    local.get("SPONSOR_STORAGE_BUCKET_PUBLIC") || "sponsor-logos-public",
  discount:
    local.get("DODO_SPONSOR_LAUNCH_DISCOUNT_CODE") || "FAYFRAMEFIRST",
};

const stats = {
  copiedFromLocal: [],
  placeholders: [],
  fixedProduction: [],
  generated: [],
};

function takeLocal(key, opts = {}) {
  const v = local.get(key);
  if (!v || !String(v).trim()) {
    stats.placeholders.push(key);
    return opts.missing || MISSING(key);
  }
  if (opts.rejectLocalhost && looksLocalhost(v)) {
    stats.placeholders.push(key);
    return opts.missing || MISSING(key);
  }
  if (opts.rejectTestProduct && opts.isDodoCredential) {
    stats.placeholders.push(key);
    return MISSING(key);
  }
  stats.copiedFromLocal.push(key);
  return v;
}

// Dodo: never copy test credentials into the production import file as "live".
// Keep gates false + test_mode until live credentials are supplied explicitly.
const dodoApi = MISSING("LIVE_DODO_PAYMENTS_API_KEY");
const dodoWebhook = MISSING("LIVE_DODO_PAYMENTS_WEBHOOK_KEY");
const dodoMonthly = MISSING("LIVE_DODO_PRODUCT_ID_PRO_MONTHLY");
const dodoYearly = MISSING("LIVE_DODO_PRODUCT_ID_PRO_YEARLY");
const dodoSponsor = MISSING("LIVE_DODO_SPONSOR_PRODUCT_ID");
stats.placeholders.push(
  "DODO_PAYMENTS_API_KEY",
  "DODO_PAYMENTS_WEBHOOK_KEY",
  "DODO_PRODUCT_ID_PRO_MONTHLY",
  "DODO_PRODUCT_ID_PRO_YEARLY",
  "DODO_SPONSOR_PRODUCT_ID"
);

const cronSecret = randomBytes(32).toString("hex");
const presenceSecret = randomBytes(32).toString("hex");
stats.generated.push("CRON_SECRET", "PRESENCE_COOKIE_SECRET");

stats.fixedProduction.push(
  "APP_BASE_URL",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_APP_URL",
  "DODO_PAYMENTS_RETURN_URL",
  "NEXT_PUBLIC_LOCAL_EDITOR",
  "DODO_PAYMENTS_ENVIRONMENT",
  "DODO_LIVE_CHECKOUT_ENABLED",
  "DODO_SPONSOR_LIVE_ENABLED",
  "NEXT_PUBLIC_ADSENSE_ENABLED",
  "NEXT_PUBLIC_ADSENSE_CMP_READY"
);

if (!resolved.supabaseUrl || looksLocalhost(resolved.supabaseUrl)) {
  resolved.supabaseUrl = MISSING("NEXT_PUBLIC_SUPABASE_URL");
  stats.placeholders.push("NEXT_PUBLIC_SUPABASE_URL");
} else {
  stats.copiedFromLocal.push("NEXT_PUBLIC_SUPABASE_URL");
}
if (!resolved.supabaseAnon) {
  resolved.supabaseAnon = MISSING("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  stats.placeholders.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
} else {
  stats.copiedFromLocal.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
}
if (!resolved.supabaseService) {
  resolved.supabaseService = MISSING("SUPABASE_SERVICE_ROLE_KEY");
  stats.placeholders.push("SUPABASE_SERVICE_ROLE_KEY");
} else {
  stats.copiedFromLocal.push("SUPABASE_SERVICE_ROLE_KEY");
}
if (!resolved.databaseUrl) {
  resolved.databaseUrl = MISSING("DATABASE_URL");
  stats.placeholders.push("DATABASE_URL");
} else {
  stats.copiedFromLocal.push("DATABASE_URL");
}
if (!resolved.directUrl) {
  resolved.directUrl = MISSING("DIRECT_URL");
  stats.placeholders.push("DIRECT_URL");
} else {
  stats.copiedFromLocal.push("DIRECT_URL");
}
if (!resolved.resend) {
  resolved.resend = MISSING("RESEND_API_KEY");
  stats.placeholders.push("RESEND_API_KEY");
} else {
  stats.copiedFromLocal.push("RESEND_API_KEY");
}
if (!resolved.adminEmails) {
  resolved.adminEmails = MISSING("SPONSOR_ADMIN_EMAILS");
  stats.placeholders.push("SPONSOR_ADMIN_EMAILS");
} else {
  stats.copiedFromLocal.push("SPONSOR_ADMIN_EMAILS");
}
if (!resolved.contactEmail) {
  resolved.contactEmail = "";
  stats.placeholders.push("SPONSOR_CONTACT_EMAIL");
} else {
  stats.copiedFromLocal.push("SPONSOR_CONTACT_EMAIL");
}
stats.copiedFromLocal.push(
  "SPONSOR_STORAGE_BUCKET_PRIVATE",
  "SPONSOR_STORAGE_BUCKET_PUBLIC",
  "SPONSOR_MAIL_FROM",
  "DODO_SPONSOR_LAUNCH_DISCOUNT_CODE"
);

const lines = [
  `# =============================================================================`,
  `# Fayframe — Vercel Production environment`,
  `# Generated: ${new Date().toISOString()}`,
  `# Canonical domain: ${PROD}`,
  `#`,
  `# STATUS: see docs/launch-qa/VERCEL_PRODUCTION_ENV_CHECKLIST.md`,
  `# DO NOT COMMIT. Import into Vercel → Production only.`,
  `# Never put service-role or Dodo secrets in NEXT_PUBLIC_* keys.`,
  `# =============================================================================`,
  ``,
  `# --- A. Public URLs (production canonical) ---`,
  `APP_BASE_URL=${PROD}`,
  `NEXT_PUBLIC_SITE_URL=${PROD}`,
  `NEXT_PUBLIC_APP_URL=${PROD}`,
  `NEXT_PUBLIC_LOCAL_EDITOR=false`,
  ``,
  `# --- B. AdSense (disabled until approval + Display unit + CMP) ---`,
  `# Candidate publisher from AdSense UI: pub-6259654696243368 → ca-pub-6259654696243368`,
  `# Left empty until verified against the live AdSense account / site approval.`,
  `NEXT_PUBLIC_ADSENSE_ENABLED=false`,
  `NEXT_PUBLIC_ADSENSE_CLIENT=`,
  `NEXT_PUBLIC_ADSENSE_ACCOUNT=`,
  `NEXT_PUBLIC_ADSENSE_SLOT=`,
  `NEXT_PUBLIC_ADSENSE_CMP_READY=false`,
  ``,
  `# --- B2. Google Analytics 4 (public measurement ID — consent-gated in app) ---`,
  `NEXT_PUBLIC_GA_ENABLED=true`,
  `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DY9S0WD31Q`,
  ``,
  `# --- C. Supabase (copied from verified local project; public + secrets) ---`,
  `NEXT_PUBLIC_SUPABASE_URL=${resolved.supabaseUrl}`,
  `NEXT_PUBLIC_SUPABASE_ANON_KEY=${resolved.supabaseAnon}`,
  `SUPABASE_SERVICE_ROLE_KEY=${resolved.supabaseService}`,
  `# Optional for serverless runtime; used by migration/ops tooling`,
  `DATABASE_URL=${resolved.databaseUrl}`,
  `DIRECT_URL=${resolved.directUrl}`,
  ``,
  `# --- D. Dodo Payments ---`,
  `# Local .env.local holds Test Mode credentials — they are NOT copied here.`,
  `# Replace __MISSING_*__ with Live Mode values only after Dodo Live is verified.`,
  `# Until then keep ENVIRONMENT=test_mode and both live gates false.`,
  `DODO_PAYMENTS_ENVIRONMENT=test_mode`,
  `DODO_LIVE_CHECKOUT_ENABLED=false`,
  `DODO_SPONSOR_LIVE_ENABLED=false`,
  `DODO_PAYMENTS_RETURN_URL=${PROD}/studio?billing=success`,
  `DODO_PAYMENTS_API_KEY=${dodoApi}`,
  `DODO_PAYMENTS_WEBHOOK_KEY=${dodoWebhook}`,
  `DODO_PRODUCT_ID_PRO_MONTHLY=${dodoMonthly}`,
  `DODO_PRODUCT_ID_PRO_YEARLY=${dodoYearly}`,
  `DODO_SPONSOR_PRODUCT_ID=${dodoSponsor}`,
  `DODO_SPONSOR_LAUNCH_DISCOUNT_CODE=${resolved.discount}`,
  ``,
  `# --- E. Sponsor admin + storage ---`,
  `SPONSOR_ADMIN_EMAILS=${resolved.adminEmails}`,
  `SPONSOR_CONTACT_EMAIL=${resolved.contactEmail}`,
  `SPONSOR_STORAGE_BUCKET_PRIVATE=${resolved.bucketPrivate}`,
  `SPONSOR_STORAGE_BUCKET_PUBLIC=${resolved.bucketPublic}`,
  ``,
  `# --- F. Email (Resend) ---`,
  `RESEND_API_KEY=${resolved.resend}`,
  `SPONSOR_MAIL_FROM=${resolved.mailFrom}`,
  ``,
  `# --- G. Security / cron / presence ---`,
  `CRON_SECRET=${cronSecret}`,
  `PRESENCE_COOKIE_SECRET=${presenceSecret}`,
  ``,
  `# --- H. Explicitly omitted (dev-only / not for Production) ---`,
  `# NEXT_PUBLIC_PRESENCE_DEMO`,
  `# FAYFRAME_DB_PASSWORD / FAYFRAME_SUPABASE_* (local bootstrap only)`,
  `# PLAYWRIGHT_* (QA only)`,
  ``,
];

const outFile = join(root, ".env.vercel.production");
writeFileSync(outFile, lines.join("\n"), "utf8");

const EXAMPLE_KEEP = new Set([
  "APP_BASE_URL",
  "NEXT_PUBLIC_SITE_URL",
  "NEXT_PUBLIC_APP_URL",
  "NEXT_PUBLIC_LOCAL_EDITOR",
  "NEXT_PUBLIC_ADSENSE_ENABLED",
  "NEXT_PUBLIC_ADSENSE_CLIENT",
  "NEXT_PUBLIC_ADSENSE_ACCOUNT",
  "NEXT_PUBLIC_ADSENSE_SLOT",
  "NEXT_PUBLIC_ADSENSE_CMP_READY",
  "NEXT_PUBLIC_GA_ENABLED",
  "NEXT_PUBLIC_GA_MEASUREMENT_ID",
  "DODO_PAYMENTS_ENVIRONMENT",
  "DODO_LIVE_CHECKOUT_ENABLED",
  "DODO_SPONSOR_LIVE_ENABLED",
  "DODO_PAYMENTS_RETURN_URL",
  "SPONSOR_STORAGE_BUCKET_PRIVATE",
  "SPONSOR_STORAGE_BUCKET_PUBLIC",
  "SPONSOR_MAIL_FROM",
  "DODO_SPONSOR_LAUNCH_DISCOUNT_CODE",
]);

const exampleLines = lines.map((line) => {
  if (!line || line.startsWith("#")) return line;
  const i = line.indexOf("=");
  if (i < 0) return line;
  const k = line.slice(0, i);
  const v = line.slice(i + 1);
  if (k === "NEXT_PUBLIC_SUPABASE_URL") {
    return `${k}=https://YOUR_PROJECT_REF.supabase.co`;
  }
  if (k === "NEXT_PUBLIC_SUPABASE_ANON_KEY") {
    return `${k}=your_public_anon_key`;
  }
  if (EXAMPLE_KEEP.has(k)) {
    if (v.startsWith("__MISSING_")) return `${k}=`;
    return line;
  }
  // Redact all other values (secrets, emails, generated tokens, product ids)
  return `${k}=`;
});

const exampleBody = exampleLines
  .join("\n")
  .replace(/__MISSING_[A-Z0-9_]+__/g, "")
  .replace(
    /# Local \.env\.local holds Test Mode[\s\S]*?# Until then keep ENVIRONMENT=test_mode and both live gates false\.\n/,
    `# Fill Dodo Live credentials only after Live Mode is verified.\n# Keep ENVIRONMENT=test_mode and both live gates false until clearance.\n`
  );

writeFileSync(
  join(root, ".env.vercel.production.example"),
  [
    `# Fayframe — Vercel Production env template (safe to commit)`,
    `# Copy values into .env.vercel.production (gitignored) or import in Vercel.`,
    `# Import scope: Production only. See docs/launch-qa/VERCEL_PRODUCTION_ENV_CHECKLIST.md`,
    ``,
    exampleBody,
  ].join("\n"),
  "utf8"
);

const fingerprint = createHash("sha256")
  .update(readFileSync(outFile))
  .digest("hex")
  .slice(0, 12);

const meta = {
  generatedAt: new Date().toISOString(),
  fingerprint,
  copiedFromLocal: [...new Set(stats.copiedFromLocal)].sort(),
  placeholders: [...new Set(stats.placeholders)].sort(),
  fixedProduction: stats.fixedProduction,
  generatedSecrets: stats.generated,
  dodoTestKeysPresentInLocal: Boolean(local.get("DODO_PAYMENTS_API_KEY")),
  dodoTestKeysCopied: false,
  adsenseCandidatePublisher: "pub-6259654696243368",
  adsenseClientLeftEmpty: true,
};

writeFileSync(
  join(root, "scripts", ".tmp-vercel-prod-env-meta.json"),
  JSON.stringify(meta, null, 2)
);

console.log("generate-vercel-production-env: wrote .env.vercel.production");
console.log(
  JSON.stringify(
    {
      fingerprint,
      copiedCount: meta.copiedFromLocal.length,
      placeholderCount: meta.placeholders.length,
      generatedSecrets: meta.generatedSecrets,
      dodoTestKeysCopied: false,
      adsenseClientLeftEmpty: true,
    },
    null,
    2
  )
);
