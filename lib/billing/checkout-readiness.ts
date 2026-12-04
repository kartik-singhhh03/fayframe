/**
 * Safe checkout readiness indicators — booleans and mode labels only.
 * Never returns API keys, webhook secrets, or product ID values.
 *
 * Concepts (kept separate — never conflate):
 * A. Environment configured (API key + payments mode)
 * B. Application checkout gate enabled
 * C. Merchant approval confirmed (explicit operator flag — fail-closed)
 * D. Live products verified (explicit operator flag — fail-closed)
 * E. Live webhook verified (explicit operator flag — fail-closed)
 * F. Actual checkout available (A–E + catalogue IDs as required)
 */

export type PaymentsEnvironment = "live_mode" | "test_mode";

export type MerchantVerificationStatus =
  | "not_applicable_test_mode"
  | "unconfirmed"
  | "operator_confirmed";

export type CatalogueVerificationStatus =
  | "not_applicable_test_mode"
  | "id_missing"
  | "id_present_unverified"
  | "operator_verified";

export type WebhookVerificationStatus =
  | "not_applicable_test_mode"
  | "secret_missing"
  | "secret_present_unverified"
  | "operator_verified";

export type CheckoutBlockReason =
  | null
  | "dodo_api_key_missing"
  | "live_mode_pro_gate_off"
  | "live_mode_sponsor_gate_off"
  | "merchant_live_unconfirmed"
  | "live_products_unverified"
  | "live_webhook_unverified"
  | "pro_monthly_product_id_missing"
  | "pro_yearly_product_id_missing"
  | "sponsor_product_id_missing"
  | "merchant_not_live";

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  return /MISSING|YOUR_|PLACEHOLDER|CHANGE_ME|TODO/i.test(value.trim());
}

function present(value: string | undefined): boolean {
  return Boolean(value && !isPlaceholder(value));
}

function explicitTrue(value: string | undefined): boolean {
  return value === "true";
}

export function getPaymentsEnvironment(): PaymentsEnvironment {
  return process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode"
    ? "live_mode"
    : "test_mode";
}

/** Operator must set this only after Dodo confirms Live payments for the merchant. */
export function isMerchantLiveConfirmed(): boolean {
  return explicitTrue(process.env.DODO_MERCHANT_LIVE_CONFIRMED);
}

/** Operator must set this only after Live catalogue products are Active and IDs match. */
export function areLiveProductsVerified(): boolean {
  return explicitTrue(process.env.DODO_LIVE_PRODUCTS_VERIFIED);
}

/** Operator must set this only after Live webhook delivery is verified end-to-end. */
export function isLiveWebhookVerified(): boolean {
  return explicitTrue(process.env.DODO_LIVE_WEBHOOK_VERIFIED);
}

/**
 * F — Actual Pro checkout available.
 * Test mode: API key + product IDs.
 * Live mode: fail-closed on gate, merchant, products, and webhook confirmation.
 */
export function computeProCheckoutAvailable(input: {
  dodoConfigured: boolean;
  environment: PaymentsEnvironment;
  liveProCheckout: boolean;
  merchantLiveConfirmed: boolean;
  liveProductsVerified: boolean;
  liveWebhookVerified: boolean;
  proMonthlyConfigured: boolean;
  proYearlyConfigured: boolean;
}): boolean {
  if (!input.dodoConfigured) return false;
  if (!input.proMonthlyConfigured || !input.proYearlyConfigured) return false;

  if (input.environment !== "live_mode") {
    return true;
  }

  return (
    input.liveProCheckout &&
    input.merchantLiveConfirmed &&
    input.liveProductsVerified &&
    input.liveWebhookVerified
  );
}

export function computeSponsorCheckoutAvailable(input: {
  dodoConfigured: boolean;
  environment: PaymentsEnvironment;
  liveProCheckout: boolean;
  liveSponsorCheckout: boolean;
  merchantLiveConfirmed: boolean;
  liveProductsVerified: boolean;
  liveWebhookVerified: boolean;
  sponsorConfigured: boolean;
}): boolean {
  if (!input.dodoConfigured || !input.sponsorConfigured) return false;

  if (input.environment !== "live_mode") {
    return true;
  }

  return (
    input.liveProCheckout &&
    input.liveSponsorCheckout &&
    input.merchantLiveConfirmed &&
    input.liveProductsVerified &&
    input.liveWebhookVerified
  );
}

export function getCheckoutReadiness() {
  const environment = getPaymentsEnvironment();
  const dodoConfigured = present(process.env.DODO_PAYMENTS_API_KEY);
  const webhookSecretConfigured = present(process.env.DODO_PAYMENTS_WEBHOOK_KEY);
  const liveProCheckout = process.env.DODO_LIVE_CHECKOUT_ENABLED === "true";
  const liveSponsorCheckout = process.env.DODO_SPONSOR_LIVE_ENABLED === "true";
  const merchantLiveConfirmed = isMerchantLiveConfirmed();
  const liveProductsVerified = areLiveProductsVerified();
  const liveWebhookVerified = isLiveWebhookVerified();

  const proMonthlyConfigured = present(
    process.env.DODO_PRODUCT_ID_PRO_MONTHLY
  );
  const proYearlyConfigured = present(process.env.DODO_PRODUCT_ID_PRO_YEARLY);
  const sponsorConfigured = present(process.env.DODO_SPONSOR_PRODUCT_ID);

  const merchantVerification: MerchantVerificationStatus =
    environment !== "live_mode"
      ? "not_applicable_test_mode"
      : merchantLiveConfirmed
        ? "operator_confirmed"
        : "unconfirmed";

  const catalogueStatus = (
    configured: boolean
  ): CatalogueVerificationStatus => {
    if (environment !== "live_mode") return "not_applicable_test_mode";
    if (!configured) return "id_missing";
    return liveProductsVerified ? "operator_verified" : "id_present_unverified";
  };

  const webhookVerification: WebhookVerificationStatus =
    environment !== "live_mode"
      ? "not_applicable_test_mode"
      : !webhookSecretConfigured
        ? "secret_missing"
        : liveWebhookVerified
          ? "operator_verified"
          : "secret_present_unverified";

  const proCheckoutAvailable = computeProCheckoutAvailable({
    dodoConfigured,
    environment,
    liveProCheckout,
    merchantLiveConfirmed,
    liveProductsVerified,
    liveWebhookVerified,
    proMonthlyConfigured,
    proYearlyConfigured,
  });

  const sponsorCheckoutAvailable = computeSponsorCheckoutAvailable({
    dodoConfigured,
    environment,
    liveProCheckout,
    liveSponsorCheckout,
    merchantLiveConfirmed,
    liveProductsVerified,
    liveWebhookVerified,
    sponsorConfigured,
  });

  let proBlockReason: CheckoutBlockReason = null;
  if (!dodoConfigured) proBlockReason = "dodo_api_key_missing";
  else if (!proMonthlyConfigured) proBlockReason = "pro_monthly_product_id_missing";
  else if (!proYearlyConfigured) proBlockReason = "pro_yearly_product_id_missing";
  else if (environment === "live_mode" && !liveProCheckout) {
    proBlockReason = "live_mode_pro_gate_off";
  } else if (environment === "live_mode" && !merchantLiveConfirmed) {
    proBlockReason = "merchant_live_unconfirmed";
  } else if (environment === "live_mode" && !liveProductsVerified) {
    proBlockReason = "live_products_unverified";
  } else if (environment === "live_mode" && !liveWebhookVerified) {
    proBlockReason = "live_webhook_unverified";
  }

  let sponsorBlockReason: CheckoutBlockReason = null;
  if (!dodoConfigured) sponsorBlockReason = "dodo_api_key_missing";
  else if (!sponsorConfigured) sponsorBlockReason = "sponsor_product_id_missing";
  else if (environment === "live_mode" && !liveProCheckout) {
    sponsorBlockReason = "live_mode_pro_gate_off";
  } else if (environment === "live_mode" && !liveSponsorCheckout) {
    sponsorBlockReason = "live_mode_sponsor_gate_off";
  } else if (environment === "live_mode" && !merchantLiveConfirmed) {
    sponsorBlockReason = "merchant_live_unconfirmed";
  } else if (environment === "live_mode" && !liveProductsVerified) {
    sponsorBlockReason = "live_products_unverified";
  } else if (environment === "live_mode" && !liveWebhookVerified) {
    sponsorBlockReason = "live_webhook_unverified";
  }

  return {
    environment,
    /** A */
    dodoConfigured,
    webhookConfigured: webhookSecretConfigured,
    /** B */
    liveProCheckout,
    liveSponsorCheckout,
    /** C */
    merchantLiveConfirmed,
    merchantVerification,
    /** D */
    liveProductsVerified,
    products: {
      proMonthlyConfigured,
      proYearlyConfigured,
      sponsorConfigured,
      proMonthlyCatalogue: catalogueStatus(proMonthlyConfigured),
      proYearlyCatalogue: catalogueStatus(proYearlyConfigured),
      sponsorCatalogue: catalogueStatus(sponsorConfigured),
    },
    /** E */
    liveWebhookVerified,
    webhookVerification,
    /** F */
    proCheckoutAvailable,
    sponsorCheckoutAvailable,
    overallLiveEligible:
      environment === "live_mode" &&
      proCheckoutAvailable &&
      merchantLiveConfirmed &&
      liveProductsVerified &&
      liveWebhookVerified,
    proBlockReason,
    sponsorBlockReason,
  };
}

export function logCheckoutBlocked(input: {
  surface: "pro" | "sponsor";
  reason: CheckoutBlockReason | string;
  planKey?: string;
}): void {
  console.warn(
    JSON.stringify({
      event: "checkout_blocked",
      surface: input.surface,
      reason: input.reason,
      ...(input.planKey ? { planKey: input.planKey } : {}),
      at: new Date().toISOString(),
    })
  );
}

/** Detect Dodo Live merchant-not-enabled errors without leaking raw payloads. */
export function isMerchantNotLiveError(error: unknown): boolean {
  const parts: string[] = [];
  if (error instanceof Error) parts.push(error.message);
  if (error && typeof error === "object") {
    const e = error as {
      status?: number;
      message?: string;
      error?: { code?: string; message?: string; error_code?: string };
      code?: string;
    };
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

export const CUSTOMER_CHECKOUT_UNAVAILABLE =
  "Pro checkout is temporarily unavailable while billing setup is being finalized. Free creative tools remain available.";

export const CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE =
  "Sponsorship checkout is temporarily unavailable while billing setup is being finalized.";

export type CheckoutClientErrorCode =
  | "checkout_disabled"
  | "merchant_not_live"
  | "authentication_required"
  | "invalid_product"
  | "product_unavailable"
  | "provider_unavailable"
  | "unexpected_error";

export function sanitizeCheckoutClientError(raw: string): string {
  if (
    /MERCHANT_NOT_LIVE|Live payments not enabled|DODO_|LIVE_CHECKOUT|environment variable|webhook|product_id|Request failed with status code|status code 403|status code 503|status code 500/i.test(
      raw
    )
  ) {
    return CUSTOMER_CHECKOUT_UNAVAILABLE;
  }
  return raw;
}

/** Map Axios / fetch failures to safe customer copy + machine code. */
export function resolveCheckoutClientError(error: unknown): {
  message: string;
  code: CheckoutClientErrorCode;
  status?: number;
} {
  const status =
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "status" in error.response
      ? Number((error.response as { status?: number }).status)
      : undefined;

  const data =
    error &&
    typeof error === "object" &&
    "response" in error &&
    error.response &&
    typeof error.response === "object" &&
    "data" in error.response
      ? (error.response as { data?: { error?: string; code?: string } }).data
      : undefined;

  const serverCode = typeof data?.code === "string" ? data.code : "";
  const serverError = typeof data?.error === "string" ? data.error : "";

  if (status === 401 || serverCode === "authentication_required") {
    return {
      message: "Sign in with Google to upgrade to Fayframe Pro.",
      code: "authentication_required",
      status,
    };
  }
  if (
    serverCode === "merchant_not_live" ||
    /MERCHANT_NOT_LIVE|Live payments not enabled/i.test(serverError)
  ) {
    return {
      message: CUSTOMER_CHECKOUT_UNAVAILABLE,
      code: "merchant_not_live",
      status,
    };
  }
  if (
    status === 403 ||
    serverCode === "checkout_disabled" ||
    /temporarily unavailable while billing setup/i.test(serverError)
  ) {
    return {
      message: CUSTOMER_CHECKOUT_UNAVAILABLE,
      code: "checkout_disabled",
      status,
    };
  }
  if (status === 400 || serverCode === "invalid_product") {
    return {
      message: CUSTOMER_CHECKOUT_UNAVAILABLE,
      code: "invalid_product",
      status,
    };
  }
  if (status === 503 || serverCode === "product_unavailable") {
    return {
      message: CUSTOMER_CHECKOUT_UNAVAILABLE,
      code: "product_unavailable",
      status,
    };
  }
  if (status && status >= 500) {
    return {
      message: CUSTOMER_CHECKOUT_UNAVAILABLE,
      code: "provider_unavailable",
      status,
    };
  }

  const raw =
    serverError ||
    (error instanceof Error ? error.message : "Checkout failed");
  return {
    message: sanitizeCheckoutClientError(raw),
    code: "unexpected_error",
    status,
  };
}
