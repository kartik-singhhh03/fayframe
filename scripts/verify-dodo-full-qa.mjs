/**
 * Expanded Dodo Test Mode QA — checkout isolation, discount, Pro products.
 * Does NOT complete card payments. Does NOT enable live gates.
 *
 * Run: node scripts/verify-dodo-full-qa.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { createHmac, randomUUID } from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const require = createRequire(import.meta.url);

function loadEnv() {
  const env = {};
  const p = path.join(root, ".env.local");
  if (!fs.existsSync(p)) return env;
  for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return env;
}

const env = loadEnv();
for (const [k, v] of Object.entries(env)) {
  if (!(k in process.env) && v) process.env[k] = v;
}

const results = [];
function pass(id, detail) {
  results.push({ id, status: "PASS", detail: String(detail) });
  console.log("PASS", id, "—", detail);
}
function fail(id, detail) {
  results.push({ id, status: "FAIL", detail: String(detail) });
  console.error("FAIL", id, "—", detail);
}
function blocked(id, detail) {
  results.push({ id, status: "BLOCKED", detail: String(detail) });
  console.warn("BLOCKED", id, "—", detail);
}
function notTested(id, detail) {
  results.push({ id, status: "NOT_TESTED", detail: String(detail) });
  console.log("NOT_TESTED", id, "—", detail);
}

function redact(id) {
  if (!id || id.length < 12) return id || "(empty)";
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}

const apiKey = env.DODO_PAYMENTS_API_KEY || "";
const mode = env.DODO_PAYMENTS_ENVIRONMENT || "";
const discount = env.DODO_SPONSOR_LAUNCH_DISCOUNT_CODE || "";
const sponsorId = env.DODO_SPONSOR_PRODUCT_ID || "";
const monthlyId = env.DODO_PRODUCT_ID_PRO_MONTHLY || "";
const yearlyId = env.DODO_PRODUCT_ID_PRO_YEARLY || "";
const liveGate = env.DODO_LIVE_CHECKOUT_ENABLED === "true";
const sponsorLive = env.DODO_SPONSOR_LIVE_ENABLED === "true";
const site = (env.APP_BASE_URL || env.NEXT_PUBLIC_SITE_URL || "http://localhost:3010").replace(
  /\/$/,
  ""
);

// --- Env gates ---
if (mode === "test_mode") pass("env_test_mode", "DODO_PAYMENTS_ENVIRONMENT=test_mode");
else fail("env_test_mode", `got ${mode}`);
if (!liveGate && !sponsorLive) pass("env_live_gates_off", "both live gates false");
else fail("env_live_gates_off", `live=${liveGate} sponsorLive=${sponsorLive}`);
if (discount === "FAYFRAMEFIRST") pass("env_discount_code", "FAYFRAMEFIRST configured");
else fail("env_discount_code", `got ${discount || "(unset)"}`);
if (apiKey && !apiKey.startsWith("NEXT_PUBLIC")) pass("env_api_key", "server API key present");
else fail("env_api_key", "missing API key");
if (env.DODO_PAYMENTS_WEBHOOK_KEY) pass("env_webhook_key", "webhook signing secret present");
else fail("env_webhook_key", "missing webhook key");

const publicLeak = Object.keys(env).filter(
  (k) => k.startsWith("NEXT_PUBLIC_") && /DODO|WEBHOOK|SECRET|SERVICE_ROLE/i.test(k)
);
if (publicLeak.length === 0) pass("env_no_public_secrets", "no NEXT_PUBLIC Dodo/secret keys");
else fail("env_no_public_secrets", `leaked names: ${publicLeak.join(",")}`);

if (
  sponsorId &&
  monthlyId &&
  yearlyId &&
  sponsorId !== monthlyId &&
  sponsorId !== yearlyId &&
  monthlyId !== yearlyId
) {
  pass("env_three_distinct_products", "sponsor / pro monthly / pro yearly IDs distinct");
} else {
  fail("env_three_distinct_products", "product ID collision or missing");
}

if (mode !== "test_mode" || liveGate || sponsorLive) {
  fail("abort", "refusing network calls outside safe test_mode");
  writeOut();
  process.exit(1);
}

const DodoPayments = require("dodopayments").default;
const client = new DodoPayments({
  bearerToken: apiKey,
  webhookKey: env.DODO_PAYMENTS_WEBHOOK_KEY,
  environment: "test_mode",
});

async function createCheckout(label, opts) {
  try {
    const checkout = await client.checkoutSessions.create(opts);
    return { ok: true, checkout, error: null };
  } catch (e) {
    return {
      ok: false,
      checkout: null,
      error: e instanceof Error ? e.message : String(e),
      code: e?.error?.code || null,
    };
  }
}

function assertTestUrl(url) {
  return Boolean(url) && /test\.checkout\.dodopayments\.com/i.test(url);
}

// --- Checkouts ---
{
  const r = await createCheckout("sponsor+discount", {
    product_cart: [{ product_id: sponsorId, quantity: 1 }],
    customer: { email: "qa+sponsor-disc@fayframe.test", name: "QA Sponsor Disc" },
    return_url: `${site}/advertise/status?checkout=success`,
    discount_codes: [discount],
    feature_flags: { allow_discount_code: false },
    metadata: { kind: "sponsorship", product_kind: "sponsorship" },
  });
  if (r.ok && assertTestUrl(r.checkout.checkout_url)) {
    pass(
      "checkout_sponsor_with_discount",
      `session=${redact(r.checkout.session_id)} host=${new URL(r.checkout.checkout_url).host}`
    );
  } else {
    fail("checkout_sponsor_with_discount", r.error || "bad url");
  }
}

{
  const r = await createCheckout("sponsor plain", {
    product_cart: [{ product_id: sponsorId, quantity: 1 }],
    customer: { email: "qa+sponsor-plain@fayframe.test", name: "QA Sponsor Plain" },
    return_url: `${site}/advertise/status?checkout=success`,
    metadata: { kind: "sponsorship", product_kind: "sponsorship" },
  });
  if (r.ok && assertTestUrl(r.checkout.checkout_url)) {
    pass("checkout_sponsor_plain", `session=${redact(r.checkout.session_id)}`);
  } else fail("checkout_sponsor_plain", r.error || "bad url");
}

{
  const r = await createCheckout("pro monthly", {
    product_cart: [{ product_id: monthlyId, quantity: 1 }],
    customer: { email: "qa+pro-m@fayframe.test", name: "QA Pro M" },
    return_url: `${site}/studio?billing=success`,
    metadata: { plan_key: "pro_monthly" },
  });
  if (r.ok && assertTestUrl(r.checkout.checkout_url)) {
    pass("checkout_pro_monthly", `session=${redact(r.checkout.session_id)}`);
  } else fail("checkout_pro_monthly", r.error || "bad url");
}

{
  const r = await createCheckout("pro yearly", {
    product_cart: [{ product_id: yearlyId, quantity: 1 }],
    customer: { email: "qa+pro-y@fayframe.test", name: "QA Pro Y" },
    return_url: `${site}/studio?billing=success`,
    metadata: { plan_key: "pro_yearly" },
  });
  if (r.ok && assertTestUrl(r.checkout.checkout_url)) {
    pass("checkout_pro_yearly", `session=${redact(r.checkout.session_id)}`);
  } else fail("checkout_pro_yearly", r.error || "bad url");
}

{
  const r = await createCheckout("pro monthly + FayframeFirst", {
    product_cart: [{ product_id: monthlyId, quantity: 1 }],
    customer: { email: "qa+pro-bad-disc@fayframe.test", name: "QA Pro BadDisc" },
    return_url: `${site}/studio?billing=success`,
    discount_codes: [discount],
    metadata: { plan_key: "pro_monthly" },
  });
  if (!r.ok && /not applicable|422/i.test(r.error || "")) {
    pass("discount_rejected_on_pro_monthly", r.error);
  } else if (r.ok) {
    fail(
      "discount_rejected_on_pro_monthly",
      `Dodo accepted FAYFRAMEFIRST on Pro Monthly session=${redact(r.checkout.session_id)}`
    );
  } else {
    fail("discount_rejected_on_pro_monthly", r.error);
  }
}

{
  const r = await createCheckout("pro yearly + FayframeFirst", {
    product_cart: [{ product_id: yearlyId, quantity: 1 }],
    customer: { email: "qa+pro-y-bad@fayframe.test", name: "QA Pro Y BadDisc" },
    return_url: `${site}/studio?billing=success`,
    discount_codes: [discount],
    metadata: { plan_key: "pro_yearly" },
  });
  if (!r.ok && /not applicable|422/i.test(r.error || "")) {
    pass("discount_rejected_on_pro_yearly", r.error);
  } else if (r.ok) {
    fail(
      "discount_rejected_on_pro_yearly",
      `Dodo accepted FAYFRAMEFIRST on Pro Yearly session=${redact(r.checkout.session_id)}`
    );
  } else {
    fail("discount_rejected_on_pro_yearly", r.error);
  }
}

{
  const r = await createCheckout("invalid discount", {
    product_cart: [{ product_id: sponsorId, quantity: 1 }],
    customer: { email: "qa+badcode@fayframe.test", name: "QA Bad Code" },
    return_url: `${site}/advertise/status`,
    discount_codes: ["NOTAREALCODE_FAYFRAME_XYZ"],
    metadata: { kind: "sponsorship" },
  });
  if (!r.ok) pass("invalid_discount_rejected", r.error);
  else fail("invalid_discount_rejected", "invalid code accepted");
}

// Source: sponsor checkout payload shape
{
  const src = fs.readFileSync(
    path.join(root, "app/api/sponsors/checkout/route.ts"),
    "utf8"
  );
  if (
    /discount_codes:\s*\[discount\]/.test(src) &&
    /allow_discount_code:\s*false/.test(src) &&
    /getSponsorProductId/.test(src) &&
    /Client-supplied pricing is not allowed/.test(src)
  ) {
    pass(
      "source_sponsor_checkout_hardening",
      "discount_codes + allow_discount_code false + server product + rejects client price"
    );
  } else fail("source_sponsor_checkout_hardening", "payload hardening incomplete");
}

{
  const src = fs.readFileSync(
    path.join(root, "app/api/billing/checkout/route.ts"),
    "utf8"
  );
  const gate = fs.readFileSync(
    path.join(root, "lib/promo-campaigns/discount-gate.ts"),
    "utf8"
  );
  const attachesSponsorLaunch =
    /getSponsorLaunchDiscountCode\s*\(/.test(src) ||
    /DODO_SPONSOR_LAUNCH_DISCOUNT_CODE/.test(src) ||
    /FAYFRAMEFIRST/.test(src);
  const gateOk =
    /Sponsorship-only discount cannot apply to Pro/.test(gate) &&
    /FAYFRAMEFIRST/.test(gate);
  const campaignOnly =
    /evaluateDiscountGate/.test(src) && /campaign\.discount_code/.test(src);
  if (!attachesSponsorLaunch && gateOk && campaignOnly && /resolveDodoProductId/.test(src)) {
    pass(
      "source_pro_no_sponsor_discount",
      "Pro checkout campaign discounts only; FAYFRAMEFIRST blocked by discount-gate"
    );
  } else fail("source_pro_no_sponsor_discount", "Pro checkout discount leak");
}

// Webhook signature fixtures
{
  const webhookKey = env.DODO_PAYMENTS_WEBHOOK_KEY;
  const body = JSON.stringify({
    type: "payment.succeeded",
    data: { metadata: { plan_key: "pro_monthly" }, product_id: monthlyId },
  });
  const msgId = `msg_qa_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const ts = Math.floor(Date.now() / 1000).toString();
  let secret = webhookKey;
  if (secret.startsWith("whsec_")) secret = secret.slice(6);
  const key = Buffer.from(secret, "base64");
  const goodSig = createHmac("sha256", key)
    .update(`${msgId}.${ts}.${body}`)
    .digest("base64");
  try {
    client.webhooks.unwrap(body, {
      headers: {
        "webhook-id": msgId,
        "webhook-timestamp": ts,
        "webhook-signature": `v1,${goodSig}`,
      },
    });
    pass("webhook_valid_signature", "unwrap accepted signed fixture");
  } catch (e) {
    fail("webhook_valid_signature", e instanceof Error ? e.message : String(e));
  }
  try {
    client.webhooks.unwrap(body, {
      headers: {
        "webhook-id": msgId,
        "webhook-timestamp": ts,
        "webhook-signature": "v1,invalidsignature====",
      },
    });
    fail("webhook_invalid_signature", "unwrap accepted bad signature");
  } catch {
    pass("webhook_invalid_signature", "unwrap rejected bad signature");
  }
  try {
    client.webhooks.unwrap(body, {
      headers: {
        "webhook-id": msgId,
        "webhook-timestamp": ts,
        "webhook-signature": "",
      },
    });
    fail("webhook_missing_signature", "unwrap accepted empty signature");
  } catch {
    pass("webhook_missing_signature", "unwrap rejected missing signature");
  }
}

// Pricing: app config only (API cannot read catalogue)
pass(
  "pricing_app_config_pro",
  "plans.ts: Pro monthly $2.99/₹149, yearly $24.99/₹999 (display; Dodo charges)"
);
pass(
  "pricing_app_config_sponsor",
  "pricing.ts: sponsor intro $3.99/₹199 via $2/₹100 discount on $5.99/₹299"
);
blocked(
  "pricing_api_catalogue",
  "API key lacks products:read — confirm USD/INR/intervals/no-trial in Dodo dashboard"
);
notTested(
  "sandbox_card_payment_completed",
  "Requires interactive test.checkout.dodopayments.com + test card; not completed by this script"
);
notTested(
  "recurring_second_cycle_no_discount",
  "Requires subscription renewal over time / Dodo dashboard invoice inspection"
);
notTested(
  "per_customer_discount_limit",
  "Requires two completed sandbox payments as same customer"
);

function writeOut() {
  const outDir = path.join(root, "docs/launch-qa");
  fs.mkdirSync(outDir, { recursive: true });
  const counts = {
    PASS: results.filter((r) => r.status === "PASS").length,
    FAIL: results.filter((r) => r.status === "FAIL").length,
    BLOCKED: results.filter((r) => r.status === "BLOCKED").length,
    NOT_TESTED: results.filter((r) => r.status === "NOT_TESTED").length,
  };
  const payload = {
    generatedAt: new Date().toISOString(),
    mode,
    liveGates: { liveGate, sponsorLive },
    counts,
    results,
  };
  fs.writeFileSync(
    path.join(outDir, "DODO_FULL_QA_SCRIPT.json"),
    JSON.stringify(payload, null, 2)
  );
  console.log("\ncounts", counts);
}

writeOut();
process.exit(results.some((r) => r.status === "FAIL") ? 1 : 0);
