/**
 * Consent + GA gating unit checks (no network, no secrets).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function isAnalyticsExcludedPath(pathname) {
  const p = pathname.split("?")[0] || "/";
  if (p.startsWith("/api")) return true;
  if (p.startsWith("/admin")) return true;
  if (p.startsWith("/auth")) return true;
  if (p.includes("/callback")) return true;
  if (p.startsWith("/go/")) return true;
  return false;
}

function sanitizeAnalyticsPath(pathname, search = "") {
  const base = pathname.split("?")[0] || "/";
  if (!search) return base;
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search
  );
  const allow = [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_content",
    "utm_term",
  ];
  const kept = new URLSearchParams();
  for (const key of allow) {
    const v = params.get(key);
    if (v && v.length < 120) kept.set(key, v);
  }
  const q = kept.toString();
  return q ? `${base}?${q}` : base;
}

function toGtagConsent(record) {
  const analytics = record.analytics === true;
  const advertising = record.advertising === true;
  return {
    analytics_storage: analytics ? "granted" : "denied",
    ad_storage: advertising ? "granted" : "denied",
    ad_user_data: advertising ? "granted" : "denied",
    ad_personalization: advertising ? "granted" : "denied",
  };
}

assert.equal(isAnalyticsExcludedPath("/admin/billing"), true);
assert.equal(isAnalyticsExcludedPath("/api/health"), true);
assert.equal(isAnalyticsExcludedPath("/studio"), false);
assert.equal(isAnalyticsExcludedPath("/pricing"), false);

assert.equal(
  sanitizeAnalyticsPath("/pricing", "?utm_source=x&code=SECRET&utm_medium=cpc"),
  "/pricing?utm_source=x&utm_medium=cpc"
);

assert.deepEqual(
  toGtagConsent({ analytics: true, advertising: false }),
  {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  }
);

assert.deepEqual(
  toGtagConsent({ analytics: false, advertising: false }),
  {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  }
);

const layout = readFileSync(join(root, "app/layout.tsx"), "utf8");
assert.match(layout, /AnalyticsShell/);

const gaRoot = readFileSync(
  join(root, "components/analytics/ga-root.tsx"),
  "utf8"
);
assert.match(gaRoot, /consent",\s*"default"/);
assert.match(gaRoot, /send_page_view:\s*false/);
assert.match(gaRoot, /consent\.analytics === true/);

const envExample = readFileSync(join(root, ".env.example"), "utf8");
assert.match(envExample, /NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DY9S0WD31Q/);
assert.match(envExample, /NEXT_PUBLIC_GA_ENABLED/);
assert.doesNotMatch(envExample, /NEXT_PUBLIC_GA4_API_SECRET/);
assert.match(envExample, /# GA4_API_SECRET=/);

const adsense = readFileSync(join(root, ".env.example"), "utf8");
assert.match(adsense, /NEXT_PUBLIC_ADSENSE_ENABLED=false/);
assert.match(adsense, /NEXT_PUBLIC_ADSENSE_CMP_READY=false/);

const payDialog = readFileSync(join(root, "components/pay-dialog.tsx"), "utf8");
assert.match(payDialog, /useProCheckoutAvailable/);
assert.match(payDialog, /resolveCheckoutClientError/);
assert.match(payDialog, /Temporarily unavailable|upgradeDisabled/);

console.log("test-analytics-consent: ok");
