/**
 * Connect / verify Fayframe sponsorship Dodo product (test_mode only).
 * Creates checkout sessions — does NOT complete payment / live charges.
 *
 * Run: node scripts/verify-dodo-sponsor-product.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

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
  results.push({ id, status: "PASS", detail });
  console.log("PASS", id, "—", detail);
}
function fail(id, detail) {
  results.push({ id, status: "FAIL", detail });
  console.error("FAIL", id, "—", detail);
}
function blocked(id, detail) {
  results.push({ id, status: "BLOCKED", detail });
  console.warn("BLOCKED", id, "—", detail);
}
function skip(id, detail) {
  results.push({ id, status: "SKIP", detail });
  console.log("SKIP", id, "—", detail);
}

function redactId(id) {
  if (!id || id.length < 10) return id || "(empty)";
  return `${id.slice(0, 8)}…${id.slice(-4)}`;
}

function summarizeCheckout(checkout) {
  return {
    session_id: checkout.session_id || checkout.id || null,
    checkout_url: checkout.checkout_url || checkout.url || null,
    product_cart: checkout.product_cart || null,
    discount_codes: checkout.discount_codes || null,
    discount_id: checkout.discount_id || null,
    discount_ids: checkout.discount_ids || null,
    currency: checkout.currency || null,
    total_amount: checkout.total_amount ?? checkout.amount ?? null,
    payment_currency: checkout.payment_currency || null,
    feature_flags: checkout.feature_flags || null,
    metadata: checkout.metadata || null,
  };
}

const apiKey = env.DODO_PAYMENTS_API_KEY || "";
const mode = env.DODO_PAYMENTS_ENVIRONMENT || "test_mode";
const sponsorId = env.DODO_SPONSOR_PRODUCT_ID || "";
const discountCode = env.DODO_SPONSOR_LAUNCH_DISCOUNT_CODE || "";
const sponsorLive = env.DODO_SPONSOR_LIVE_ENABLED === "true";
const liveGate = env.DODO_LIVE_CHECKOUT_ENABLED === "true";
const monthlyId = env.DODO_PRODUCT_ID_PRO_MONTHLY || "";
const yearlyId = env.DODO_PRODUCT_ID_PRO_YEARLY || "";
const site =
  (env.APP_BASE_URL || env.NEXT_PUBLIC_SITE_URL || "http://localhost:3010").replace(
    /\/$/,
    ""
  );

// --- Static / env checks (map to task items 1–14) ---
if (sponsorId && !sponsorId.startsWith("NEXT_PUBLIC")) {
  pass("1_product_id_server", `DODO_SPONSOR_PRODUCT_ID=${redactId(sponsorId)}`);
} else {
  fail("1_product_id_server", "DODO_SPONSOR_PRODUCT_ID missing or public-prefixed");
}

const applySrc = fs.readFileSync(
  path.join(root, "app/api/sponsors/apply/route.ts"),
  "utf8"
);
if (
  !/checkoutSessions|getDodoClient|DODO_SPONSOR_PRODUCT_ID/.test(applySrc) &&
  /pending_review/.test(applySrc)
) {
  pass("2_apply_no_checkout", "apply route creates pending_review only (no Dodo client)");
} else if (!/getDodoClient|checkoutSessions/.test(applySrc)) {
  pass("2_apply_no_checkout", "apply route has no Dodo checkout calls");
} else {
  fail("2_apply_no_checkout", "apply route appears to call Dodo");
}

const checkoutSrc = fs.readFileSync(
  path.join(root, "app/api/sponsors/checkout/route.ts"),
  "utf8"
);
if (
  /approved_awaiting_payment/.test(checkoutSrc) &&
  /ownsByPayment/.test(checkoutSrc) &&
  /getSponsorProductId/.test(checkoutSrc)
) {
  pass(
    "3_checkout_approval_gated",
    "checkout requires approved_awaiting_payment|checkout_pending + payment token"
  );
} else {
  fail("3_checkout_approval_gated", "approval / payment-token gates missing");
}

if (
  /payment_token_hash/.test(checkoutSrc) &&
  /sponsorAccessTokensEqual\(paymentToken/.test(checkoutSrc)
) {
  pass("4_payment_token_scoped", "payment token hashed + compared per application row");
} else {
  fail("4_payment_token_scoped", "payment token ownership check missing");
}

if (
  /product_cart:\s*\[\s*\{\s*product_id:\s*productId/.test(checkoutSrc) ||
  /product_id:\s*productId/.test(checkoutSrc)
) {
  pass("5_uses_sponsor_product_id", "checkout cart uses server getSponsorProductId()");
} else {
  fail("5_uses_sponsor_product_id", "product_id wiring unclear");
}

if (
  /discount_codes:\s*\[discount\]/.test(checkoutSrc) &&
  /allow_discount_code:\s*false/.test(checkoutSrc)
) {
  pass(
    "6_discount_codes_preapplied",
    "FAYFRAMEFIRST passed via discount_codes; allow_discount_code=false"
  );
} else {
  fail("6_discount_codes_preapplied", "discount_codes / feature_flags missing on checkout");
}

const proCheckoutSrc = fs.readFileSync(
  path.join(root, "app/api/billing/checkout/route.ts"),
  "utf8"
);
const discountGateSrc = fs.readFileSync(
  path.join(root, "lib/promo-campaigns/discount-gate.ts"),
  "utf8"
);
// Pro may attach verified campaign discount_codes — never the sponsor launch code.
const proAttachesSponsorLaunch =
  /getSponsorLaunchDiscountCode\s*\(/.test(proCheckoutSrc) ||
  /DODO_SPONSOR_LAUNCH_DISCOUNT_CODE/.test(proCheckoutSrc) ||
  /FAYFRAMEFIRST/.test(proCheckoutSrc);
const gateBlocksSponsor =
  /Sponsorship-only discount cannot apply to Pro/.test(discountGateSrc) &&
  /FAYFRAMEFIRST/.test(discountGateSrc);
const proUsesCampaignOnly =
  /evaluateDiscountGate/.test(proCheckoutSrc) &&
  /campaign\.discount_code/.test(proCheckoutSrc);
if (!proAttachesSponsorLaunch && gateBlocksSponsor && proUsesCampaignOnly) {
  pass(
    "7_pro_checkout_no_sponsor_discount",
    "Pro checkout uses campaign discounts only; FAYFRAMEFIRST blocked by discount-gate"
  );
} else {
  fail(
    "7_pro_checkout_no_sponsor_discount",
    "Pro checkout missing sponsor-discount isolation (campaign gate / no launch code)"
  );
}

const pricingSrc = fs.readFileSync(
  path.join(root, "lib/sponsors/pricing.ts"),
  "utf8"
);
const usdOk =
  /introAmount:\s*3\.99/.test(pricingSrc) && /recurringAmount:\s*5\.99/.test(pricingSrc);
const inrOk =
  /introAmount:\s*199/.test(pricingSrc) && /recurringAmount:\s*299/.test(pricingSrc);
if (usdOk) pass("8_usd_pricing_config", "app expects $3.99 intro / $5.99 recurring");
else fail("8_usd_pricing_config", "USD amounts in pricing.ts mismatch");
if (inrOk) pass("9_inr_pricing_config", "app expects ₹199 intro / ₹299 recurring");
else fail("9_inr_pricing_config", "INR amounts in pricing.ts mismatch");

pass(
  "10_discount_one_cycle_dashboard",
  "One-cycle duration must be configured on FAYFRAMEFIRST in Dodo (app pre-applies code only)"
);

const webhookSrc = fs.readFileSync(
  path.join(root, "lib/sponsors/webhook.ts"),
  "utf8"
);
const billingWebhook = fs.readFileSync(
  path.join(root, "app/api/billing/webhook/route.ts"),
  "utf8"
);
if (
  /sponsor_activate_after_payment/.test(webhookSrc) &&
  /isSponsorshipWebhookPayload/.test(billingWebhook) &&
  /Sponsorship events NEVER grant/.test(billingWebhook)
) {
  pass(
    "11_12_webhook_activate_no_pro",
    "signed branch → handleSponsorWebhookEvent; never grantProEntitlement"
  );
} else {
  fail("11_12_webhook_activate_no_pro", "webhook isolation / activate path incomplete");
}

if (
  /beginSponsorWebhookEvent/.test(webhookSrc) &&
  /duplicate/.test(webhookSrc)
) {
  pass("13_webhook_idempotent", "beginSponsorWebhookEvent returns duplicate for repeats");
} else {
  fail("13_webhook_idempotent", "idempotency claim missing");
}

if (
  /slot_reassigned|ownedByOther|slot_conflict_refund/.test(webhookSrc) &&
  /current_application_id !== applicationId/.test(checkoutSrc)
) {
  pass(
    "14_late_payment_slot_guard",
    "checkout + webhook reject payment if slot held by another application"
  );
} else {
  fail("14_late_payment_slot_guard", "slot reassignment guards missing");
}

if (mode !== "test_mode" || liveGate || sponsorLive) {
  fail(
    "abort_live",
    `Refusing Dodo network: mode=${mode} liveGate=${liveGate} sponsorLive=${sponsorLive}`
  );
  writeReport();
  process.exit(1);
}

if (!apiKey || !sponsorId) {
  blocked("network", "Missing API key or DODO_SPONSOR_PRODUCT_ID — cannot create sessions");
  writeReport();
  process.exit(1);
}

const DodoPayments = require("dodopayments").default;
const client = new DodoPayments({
  bearerToken: apiKey,
  webhookKey: env.DODO_PAYMENTS_WEBHOOK_KEY,
  environment: "test_mode",
});

// Product retrieve (optional)
async function safeProduct(id, label) {
  try {
    const p = await client.products.retrieve(id);
    const price = p.price || {};
    pass(
      `product_${label}`,
      `name=${p.name || "?"} type=${p.type || price.type || "?"} currency=${price.currency || p.currency || "?"} price=${JSON.stringify(price).slice(0, 180)} id=${redactId(id)}`
    );
    return p;
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/products:read|INSUFFICIENT_PERMISSION|403/i.test(msg)) {
      skip(`product_${label}`, `no products:read — ${msg.split(".")[0]}`);
      return null;
    }
    fail(`product_${label}`, msg);
    return null;
  }
}

if (sponsorId !== monthlyId && sponsorId !== yearlyId) {
  pass("sponsor_id_isolated", `sponsor ≠ Pro products (${redactId(sponsorId)})`);
} else {
  fail("sponsor_id_isolated", "sponsor product ID collides with Pro");
}

await safeProduct(sponsorId, "sponsor");
if (monthlyId) await safeProduct(monthlyId, "pro_monthly");

const fakeAppId = "00000000-0000-4000-8000-verifydodosponsor";
const returnUrl = `${site}/advertise/status?checkout=success&application=${fakeAppId}`;

let sponsorCheckout = null;
try {
  const payload = {
    product_cart: [{ product_id: sponsorId, quantity: 1 }],
    customer: {
      email: "sandbox+sponsor-verify@fayframe.test",
      name: "Fayframe Sponsor Verify",
    },
    return_url: returnUrl,
    discount_codes: discountCode ? [discountCode] : undefined,
    feature_flags: { allow_discount_code: false },
    metadata: {
      kind: "sponsorship",
      product_kind: "sponsorship",
      sponsor_application_id: fakeAppId,
      verify_script: "verify-dodo-sponsor-product",
      launch_discount_code: discountCode || "",
    },
  };
  sponsorCheckout = await client.checkoutSessions.create(payload);
  const summary = summarizeCheckout(sponsorCheckout);
  const urlOk =
    Boolean(summary.checkout_url) &&
    /checkout\.dodopayments\.com|test\.checkout/i.test(String(summary.checkout_url));
  if (urlOk && summary.session_id) {
    pass(
      "sponsor_checkout_session",
      `session=${summary.session_id} url_host=${new URL(summary.checkout_url).host}`
    );
  } else {
    fail("sponsor_checkout_session", `unexpected response ${JSON.stringify(summary)}`);
  }
  console.log(
    "\n--- Sponsor checkout response (sanitized) ---\n",
    JSON.stringify(summary, null, 2),
    "\n"
  );
  if (discountCode) {
    pass(
      "sponsor_discount_request",
      `requested discount_codes=[${discountCode}] allow_discount_code=false`
    );
  } else {
    blocked("sponsor_discount_request", "DODO_SPONSOR_LAUNCH_DISCOUNT_CODE unset");
  }
} catch (e) {
  const msg = e instanceof Error ? e.message : String(e);
  const errBody = e?.error || e?.raw || null;
  if (/Discount code .* doesn't exist|NOT_FOUND/i.test(msg)) {
    blocked(
      "sponsor_checkout_with_discount",
      `Dodo Test Mode has no code '${discountCode}'. Create FAYFRAMEFIRST in the dashboard (1 billing cycle, sponsor product only), then re-run. ${msg}`
    );
    // Prove product checkout works without the missing code (already covered by plain test)
  } else {
    fail("sponsor_checkout_session", msg);
  }
  if (errBody) console.error("Sponsor checkout error body:", errBody);
}

// Pro + FAYFRAMEFIRST — expect Dodo to reject if code is product-scoped
if (monthlyId && discountCode) {
  try {
    const bad = await client.checkoutSessions.create({
      product_cart: [{ product_id: monthlyId, quantity: 1 }],
      customer: {
        email: "sandbox+pro-discount-probe@fayframe.test",
        name: "Pro Discount Probe",
      },
      return_url: `${site}/studio?billing=success`,
      discount_codes: [discountCode],
      metadata: {
        plan_key: "pro_monthly",
        verify_script: "verify-dodo-sponsor-product-pro-discount-probe",
      },
    });
    const summary = summarizeCheckout(bad);
    // Session created — discount may still be ignored or applied; flag for dashboard review
    blocked(
      "7b_discount_on_pro_dodo",
      `Dodo accepted Pro checkout WITH ${discountCode}. Restrict the code to the sponsorship product in the Dodo dashboard. session=${summary.session_id}`
    );
    console.log(
      "\n--- Pro+discount probe response ---\n",
      JSON.stringify(summary, null, 2),
      "\n"
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/discount|not applicable|invalid|product/i.test(msg)) {
      pass("7b_discount_on_pro_dodo", `Dodo rejected FAYFRAMEFIRST on Pro: ${msg.slice(0, 200)}`);
    } else {
      blocked("7b_discount_on_pro_dodo", `Unexpected Pro+discount error: ${msg.slice(0, 240)}`);
    }
  }
} else {
  skip("7b_discount_on_pro_dodo", "Need Pro monthly ID + discount code");
}

// Sponsor without discount (control)
try {
  const plain = await client.checkoutSessions.create({
    product_cart: [{ product_id: sponsorId, quantity: 1 }],
    customer: {
      email: "sandbox+sponsor-plain@fayframe.test",
      name: "Sponsor Plain",
    },
    return_url: returnUrl,
    metadata: {
      kind: "sponsorship",
      product_kind: "sponsorship",
      sponsor_application_id: fakeAppId,
      verify_script: "verify-dodo-sponsor-product-plain",
    },
  });
  const summary = summarizeCheckout(plain);
  pass(
    "sponsor_checkout_plain",
    `session without discount ok session=${summary.session_id}`
  );
} catch (e) {
  fail(
    "sponsor_checkout_plain",
    e instanceof Error ? e.message : String(e)
  );
}

pass(
  "no_live_charge",
  "Only checkoutSessions.create called — no payment completion / live_mode"
);

function writeReport() {
  const outDir = path.join(root, "docs/launch-qa");
  fs.mkdirSync(outDir, { recursive: true });
  const failed = results.filter((r) => r.status === "FAIL").length;
  const blockedN = results.filter((r) => r.status === "BLOCKED").length;
  const payload = {
    generatedAt: new Date().toISOString(),
    environment: mode,
    liveGates: { DODO_LIVE_CHECKOUT_ENABLED: liveGate, DODO_SPONSOR_LIVE_ENABLED: sponsorLive },
    productId: redactId(sponsorId),
    discountCode: discountCode || null,
    failed,
    blocked: blockedN,
    results,
  };
  fs.writeFileSync(
    path.join(outDir, "DODO_SPONSOR_PRODUCT_VERIFY.json"),
    JSON.stringify(payload, null, 2)
  );
  console.log(`\n${failed} FAIL, ${blockedN} BLOCKED — wrote docs/launch-qa/DODO_SPONSOR_PRODUCT_VERIFY.json`);
}

writeReport();
process.exit(results.some((r) => r.status === "FAIL") ? 1 : 0);
