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
assert.match(layout, /ConsentModeBootstrap/);

const bootstrapComp = readFileSync(
  join(root, "components/analytics/consent-mode-bootstrap.tsx"),
  "utf8"
);
assert.match(bootstrapComp, /ff-consent-mode-default/);
assert.match(bootstrapComp, /dangerouslySetInnerHTML/);
assert.doesNotMatch(bootstrapComp, /\buseEffect\s*\(/);

const snippet = readFileSync(
  join(root, "lib/analytics/consent-bootstrap-snippet.ts"),
  "utf8"
);
assert.match(snippet, /consent",\s*"default"/);
assert.match(snippet, /analytics_storage:\s*"denied"/);
assert.match(snippet, /ad_storage:\s*"denied"/);
assert.match(snippet, /ff_consent_v1|CONSENT_STORAGE_KEY/);

const gaRoot = readFileSync(
  join(root, "components/analytics/ga-root.tsx"),
  "utf8"
);
assert.doesNotMatch(gaRoot, /consent",\s*"default"/);
assert.match(gaRoot, /consent",\s*"update"/);
assert.match(gaRoot, /send_page_view:\s*false/);
assert.match(gaRoot, /consent\.analytics === true/);

const provider = readFileSync(
  join(root, "components/analytics/consent-provider.tsx"),
  "utf8"
);
assert.match(
  provider,
  /writeConsent\(\{\s*analytics:\s*true,\s*advertising:\s*false/
);

const envExample = readFileSync(join(root, ".env.example"), "utf8");
assert.match(envExample, /NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DY9S0WD31Q/);
assert.match(envExample, /NEXT_PUBLIC_GA_ENABLED/);
assert.doesNotMatch(envExample, /NEXT_PUBLIC_GA4_API_SECRET/);
assert.match(envExample, /# GA4_API_SECRET=/);

assert.match(envExample, /NEXT_PUBLIC_ADSENSE_ENABLED=false/);
assert.match(envExample, /NEXT_PUBLIC_ADSENSE_CMP_READY=false/);

const payDialog = readFileSync(join(root, "components/pay-dialog.tsx"), "utf8");
assert.match(payDialog, /useProCheckoutAvailable/);
assert.match(payDialog, /resolveCheckoutClientError/);
assert.match(payDialog, /Temporarily unavailable|upgradeDisabled/);

// No GTM container install in app sources
const grepped = [
  "app/layout.tsx",
  "components/analytics/ga-root.tsx",
  "components/analytics/consent-mode-bootstrap.tsx",
  "components/ads/adsense-script.tsx",
].map((rel) => readFileSync(join(root, rel), "utf8")).join("\n");
assert.doesNotMatch(grepped, /GTM-[A-Z0-9]+/);

const eventsTaxonomy = readFileSync(
  join(root, "lib/analytics/events.ts"),
  "utf8"
);
for (const name of [
  "pricing_viewed",
  "plan_selected",
  "checkout_blocked",
  "mask_refinement_opened",
  "mask_refinement_completed",
  "auth_prompt_shown",
  "auth_resume_started",
  "auth_resume_completed",
  "advertise_page_viewed",
  "advertise_form_submitted",
  "generate_lead",
  "background_changed",
  "text_layer_added",
  "style_preset_selected",
  "promo_banner_viewed",
  "house_promotion_clicked",
]) {
  assert.match(eventsTaxonomy, new RegExp(`${name}:\\s*"${name}"`));
}

const trackSrc = readFileSync(join(root, "lib/analytics/track.ts"), "utf8");
assert.match(trackSrc, /analyticsAllowed/);
assert.match(trackSrc, /BLOCKED_PARAM_KEYS/);
assert.match(trackSrc, /latitude|longitude|gps/);
assert.match(trackSrc, /id_token|refresh_token/);

const pricingSrc = readFileSync(join(root, "app/pricing/page.tsx"), "utf8");
assert.match(pricingSrc, /AnalyticsEvents\.pricing_viewed/);
assert.match(pricingSrc, /AnalyticsEvents\.plan_selected/);
assert.match(pricingSrc, /AnalyticsEvents\.checkout_blocked/);
assert.match(pricingSrc, /AnalyticsEvents\.begin_checkout/);

const studioSrc = readFileSync(join(root, "app/studio/page.tsx"), "utf8");
assert.match(studioSrc, /mask_refinement_opened/);
assert.match(studioSrc, /mask_refinement_completed/);
assert.match(studioSrc, /auth_resume_completed/);
assert.match(studioSrc, /file_source:\s*"gallery"/);
assert.match(studioSrc, /file_source:\s*"camera"/);

const removeBgSrc = readFileSync(
  join(root, "components/remove-bg/remove-bg-workspace.tsx"),
  "utf8"
);
assert.match(removeBgSrc, /background_changed/);
assert.match(removeBgSrc, /mask_refinement_completed/);
assert.match(removeBgSrc, /AnalyticsEvents\.export_started/);
assert.match(removeBgSrc, /AnalyticsEvents\.export_completed/);
assert.match(removeBgSrc, /AnalyticsEvents\.export_failed/);
assert.match(removeBgSrc, /AnalyticsEvents\.image_upload_failed/);
assert.match(removeBgSrc, /file_source:\s*"sample"/);
assert.doesNotMatch(
  removeBgSrc,
  /track\(AnalyticsEvents\.download_completed/
);

const advertiseSrc = readFileSync(
  join(root, "components/sponsors/advertise-client.tsx"),
  "utf8"
);
assert.match(advertiseSrc, /advertise_page_viewed/);
assert.match(advertiseSrc, /generate_lead/);
assert.doesNotMatch(advertiseSrc, /track\([^)]*email/);

const showcaseSrc = readFileSync(
  join(root, "components/sponsors/sponsor-showcase.tsx"),
  "utf8"
);
assert.match(showcaseSrc, /sponsor_section_view/);
assert.match(showcaseSrc, /advertise_cta_click/);

const utmGuide = readFileSync(
  join(root, "docs/analytics/FAYFRAME_UTM_TRACKING_GUIDE.md"),
  "utf8"
);
assert.match(utmGuide, /utm_source=instagram/);
assert.match(utmGuide, /utm_source=x/);
assert.match(utmGuide, /Do not overwrite/);

const customDefs = readFileSync(
  join(root, "docs/analytics/FAYFRAME_GA4_CUSTOM_DEFINITIONS.md"),
  "utf8"
);
assert.match(customDefs, /tool_name/);
assert.match(customDefs, /Create custom dimensions/);

const fullReport = readFileSync(
  join(root, "docs/analytics/FAYFRAME_COMPLETE_GA4_ANALYTICS_REPORT.md"),
  "utf8"
);
assert.match(fullReport, /G-DY9S0WD31Q/);
assert.match(fullReport, /Measurement Protocol/);
assert.match(fullReport, /BigQuery/);
assert.match(fullReport, /Consent-managed/);

const playbook = readFileSync(
  join(root, "docs/analytics/FAYFRAME_GA4_REPORTING_PLAYBOOK.md"),
  "utf8"
);
assert.match(playbook, /Demographic details/);
assert.match(playbook, /Looker Studio/);
assert.match(playbook, /Data retention/);
assert.match(playbook, /Funnel A/);

const advancedAudit = readFileSync(
  join(root, "docs/analytics/FAYFRAME_GA4_ADVANCED_REPORTING_AUDIT.md"),
  "utf8"
);
assert.match(advancedAudit, /Four-layer event status/);
assert.match(advancedAudit, /Google Signals/);
assert.match(advancedAudit, /Basic vs Advanced Consent Mode/);
assert.match(advancedAudit, /do not dual-fire|Do not dual-fire/i);

console.log("test-analytics-consent: ok");
