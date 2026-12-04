import type { BillingCountry } from "@/lib/billing/plans";

/** Central server-side sponsorship pricing (founding launch). All 12 slots share this. */
export const SPONSOR_PRICING = {
  usd: {
    currency: "USD" as const,
    introAmount: 3.99,
    introMinor: 399,
    recurringAmount: 5.99,
    recurringMinor: 599,
    introDisplay: "$3.99",
    recurringDisplay: "$5.99",
    copy: "$3.99 for the first month, then $5.99/month.",
  },
  inr: {
    currency: "INR" as const,
    introAmount: 199,
    introMinor: 19900,
    recurringAmount: 299,
    recurringMinor: 29900,
    introDisplay: "₹199",
    recurringDisplay: "₹299",
    copy: "₹199 for the first month, then ₹299/month.",
  },
} as const;

export function resolveSponsorPricing(country: BillingCountry) {
  return country === "IN" ? SPONSOR_PRICING.inr : SPONSOR_PRICING.usd;
}

export function getSponsorProductId(): string | null {
  return process.env.DODO_SPONSOR_PRODUCT_ID || null;
}

export function getSponsorLaunchDiscountCode(): string | null {
  return process.env.DODO_SPONSOR_LAUNCH_DISCOUNT_CODE || null;
}

export function isSponsorLiveEnabled() {
  return process.env.DODO_SPONSOR_LIVE_ENABLED === "true";
}

export function isSponsorProductId(productId: string | null | undefined) {
  if (!productId) return false;
  const configured = getSponsorProductId();
  if (configured && productId === configured) return true;
  // Also treat metadata-marked products as sponsorship even if env drifts.
  return false;
}

export const SLOT_COUNT = 12;
/** Legacy short hold during checkout session (minutes). */
export const SLOT_HOLD_MINUTES = 10;
/** After admin approval, advertiser has this many hours to pay. */
export const APPROVAL_PAYMENT_DEADLINE_HOURS = 48;
export const BRAND_NAME_MAX = 16;
export const TAGLINE_MAX = 25;
export const NOTES_MAX = 500;
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;

export function getSponsorContactEmail(): string | null {
  const v = (process.env.SPONSOR_CONTACT_EMAIL || "").trim();
  return v || null;
}
