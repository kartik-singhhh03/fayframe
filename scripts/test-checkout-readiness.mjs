/**
 * Unit-style checks for fail-closed Live readiness + MERCHANT_NOT_LIVE detection.
 * Does not call Dodo or enable gates.
 */
import assert from "node:assert/strict";

function isMerchantNotLiveError(error) {
  const parts = [];
  if (error instanceof Error) parts.push(error.message);
  if (error && typeof error === "object") {
    const e = error;
    if (e.message) parts.push(String(e.message));
    if (e.code) parts.push(String(e.code));
    if (e.error?.code) parts.push(String(e.error.code));
    if (e.error?.error_code) parts.push(String(e.error.error_code));
    if (e.error?.message) parts.push(String(e.error.message));
    try {
      parts.push(JSON.stringify(e.error ?? {}));
    } catch {
      /* ignore */
    }
  }
  const blob = parts.join(" ").toUpperCase();
  return (
    blob.includes("MERCHANT_NOT_LIVE") ||
    blob.includes("LIVE PAYMENTS NOT ENABLED FOR MERCHANT") ||
    blob.includes("MERCHANT NOT LIVE")
  );
}

function computeProCheckoutAvailable(input) {
  if (!input.dodoConfigured) return false;
  if (!input.proMonthlyConfigured || !input.proYearlyConfigured) return false;
  if (input.environment !== "live_mode") return true;
  return (
    input.liveProCheckout &&
    input.merchantLiveConfirmed &&
    input.liveProductsVerified &&
    input.liveWebhookVerified
  );
}

function sanitizeCheckoutClientError(raw) {
  if (
    /MERCHANT_NOT_LIVE|Live payments not enabled|DODO_|LIVE_CHECKOUT|environment variable|webhook|product_id|Request failed with status code|status code 403|status code 503|status code 500/i.test(
      raw
    )
  ) {
    return "Pro checkout is temporarily unavailable while billing setup is being finalized. Free creative tools remain available.";
  }
  return raw;
}

assert.equal(
  isMerchantNotLiveError(new Error("403 Live payments not enabled for merchant")),
  true
);
assert.equal(
  isMerchantNotLiveError({
    status: 403,
    error: { code: "MERCHANT_NOT_LIVE", message: "Live payments not enabled for merchant" },
  }),
  true
);
assert.equal(isMerchantNotLiveError(new Error("Authentication required")), false);

assert.equal(
  computeProCheckoutAvailable({
    dodoConfigured: true,
    environment: "live_mode",
    liveProCheckout: true,
    merchantLiveConfirmed: false,
    liveProductsVerified: true,
    liveWebhookVerified: true,
    proMonthlyConfigured: true,
    proYearlyConfigured: true,
  }),
  false,
  "gates alone must not unlock Live checkout"
);

assert.equal(
  computeProCheckoutAvailable({
    dodoConfigured: true,
    environment: "live_mode",
    liveProCheckout: true,
    merchantLiveConfirmed: true,
    liveProductsVerified: true,
    liveWebhookVerified: true,
    proMonthlyConfigured: true,
    proYearlyConfigured: true,
  }),
  true
);

assert.equal(
  computeProCheckoutAvailable({
    dodoConfigured: true,
    environment: "test_mode",
    liveProCheckout: false,
    merchantLiveConfirmed: false,
    liveProductsVerified: false,
    liveWebhookVerified: false,
    proMonthlyConfigured: true,
    proYearlyConfigured: true,
  }),
  true,
  "test mode does not require Live operator confirms"
);

assert.match(
  sanitizeCheckoutClientError("403 Live payments not enabled for merchant"),
  /temporarily unavailable/i
);
assert.match(
  sanitizeCheckoutClientError("Request failed with status code 403"),
  /Free creative tools remain available/
);

console.log("test-checkout-readiness: ok");
