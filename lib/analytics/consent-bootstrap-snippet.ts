import { CONSENT_STORAGE_KEY } from "./config";

/**
 * Synchronous Consent Mode bootstrap for Tag Assistant / gtag.
 * Must run before any Google measurement config. Keep as plain JS string
 * for a server-rendered inline script (not a React effect).
 */
export function getConsentDefaultBootstrapScript(): string {
  // Storage key inlined so the snippet has no build-time imports at runtime.
  const key = CONSENT_STORAGE_KEY;
  return `
(function(){
  try {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== "function") {
      window.gtag = function gtag(){ window.dataLayer.push(arguments); };
    }
    window.gtag("consent", "default", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      wait_for_update: 500
    });
    var raw = null;
    try { raw = window.localStorage.getItem(${JSON.stringify(key)}); } catch (e) {}
    if (!raw) return;
    var c = JSON.parse(raw);
    if (!c || c.decided !== true) return;
    var analytics = c.analytics === true;
    var advertising = c.advertising === true;
    window.gtag("consent", "update", {
      analytics_storage: analytics ? "granted" : "denied",
      ad_storage: advertising ? "granted" : "denied",
      ad_user_data: advertising ? "granted" : "denied",
      ad_personalization: advertising ? "granted" : "denied"
    });
  } catch (err) {}
})();
`.trim();
}
