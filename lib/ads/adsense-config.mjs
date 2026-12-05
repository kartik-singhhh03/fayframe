/**
 * Safe AdSense configuration.
 * Ad serving stays off unless explicitly enabled with valid IDs and CMP readiness.
 * Site-ownership verification uses a dedicated publisher constant (meta only).
 */

const CLIENT_RE = /^ca-pub-\d{10,20}$/i;
const SLOT_RE = /^\d{6,20}$/;

/**
 * Google AdSense site verification publisher (meta tag only).
 * Does not enable ad serving by itself.
 */
export const ADSENSE_SITE_VERIFICATION_ACCOUNT = "ca-pub-6259654696243368";

function truthy(value) {
  const v = (value || "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

export function normalizeAdSenseClient(raw) {
  const value = (raw || "").trim();
  if (!value) return null;
  if (/x{4,}/i.test(value) || /your[_-]?publisher/i.test(value)) return null;
  if (!CLIENT_RE.test(value)) return null;
  return value;
}

export function normalizeAdSenseSlot(raw) {
  const value = (raw || "").trim();
  if (!value) return null;
  if (/x{4,}/i.test(value) || /your[_-]?slot/i.test(value)) return null;
  if (!SLOT_RE.test(value)) return null;
  return value;
}

/** pub-XXXXXXXX for ads.txt (strip ca- prefix). */
export function toAdsTxtPublisher(client) {
  return client.replace(/^ca-/i, "");
}

export function parseAdSenseConfig(env = process.env) {
  const enabledFlag = truthy(env.NEXT_PUBLIC_ADSENSE_ENABLED);
  const client = normalizeAdSenseClient(env.NEXT_PUBLIC_ADSENSE_CLIENT);
  const slot = normalizeAdSenseSlot(env.NEXT_PUBLIC_ADSENSE_SLOT);
  const account =
    normalizeAdSenseClient(env.NEXT_PUBLIC_ADSENSE_ACCOUNT) || client;
  const cmpReady = truthy(env.NEXT_PUBLIC_ADSENSE_CMP_READY);

  // Personalized ads for EEA/UK/CH require a Google-certified CMP (IAB TCF).
  // Until CMP_READY is set, never request ads — even if ENABLED + IDs are set.
  const canServeAds = Boolean(enabledFlag && client && slot && cmpReady);
  const canVerifySite = Boolean(account);
  const adsTxtPublisher = client ? toAdsTxtPublisher(client) : null;

  return {
    enabledFlag,
    client,
    slot,
    account,
    cmpReady,
    canServeAds,
    canVerifySite,
    adsTxtPublisher,
  };
}

export function getAdSenseConfig() {
  return parseAdSenseConfig();
}
