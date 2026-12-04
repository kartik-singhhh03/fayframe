export type PlanKey = "pro_monthly" | "pro_yearly";
export type BillingCountry = "IN" | "US" | "OTHER";

export interface LocalizedPrice {
  currency: "USD" | "INR";
  /** Major units for display (e.g. 2.99 or 149) */
  amount: number;
  /** Minor units for Dodo/API reference (cents / paise) */
  amountMinor: number;
  display: string;
}

export interface PlanDefinition {
  key: PlanKey;
  name: string;
  description: string;
  interval: "month" | "year";
  /** Base catalogue (USD) */
  baseUsd: LocalizedPrice;
  /** India localized pricing (country IN) */
  indiaInr: LocalizedPrice;
  monthlyEquivalentDisplay?: string;
  savingsLabel?: string;
  features: string[];
  highlighted?: boolean;
}

/**
 * Server-controlled pricing module.
 * Display uses trusted geo hints; actual charge is resolved by Dodo
 * (localized pricing / adaptive currency) — never from browser FX.
 */
export const FAYFRAME_PLANS: PlanDefinition[] = [
  {
    key: "pro_monthly",
    name: "Pro Monthly",
    description: "Full toolkit billed monthly",
    interval: "month",
    baseUsd: {
      currency: "USD",
      amount: 2.99,
      amountMinor: 299,
      display: "$2.99",
    },
    indiaInr: {
      currency: "INR",
      amount: 149,
      amountMinor: 14900,
      display: "₹149",
    },
    highlighted: true,
    features: [
      "Advanced mask refinement",
      "Premium fonts & style presets",
      "Advanced typography effects",
      "PDF + HD export",
      "Advanced image controls",
      "No watermark",
      "Customer portal billing",
    ],
  },
  {
    key: "pro_yearly",
    name: "Pro Yearly",
    description: "Best value — billed annually",
    interval: "year",
    baseUsd: {
      currency: "USD",
      amount: 24.99,
      amountMinor: 2499,
      display: "$24.99",
    },
    indiaInr: {
      currency: "INR",
      amount: 999,
      amountMinor: 99900,
      display: "₹999",
    },
    monthlyEquivalentDisplay: "≈ $2.08 / mo (USD catalogue)",
    savingsLabel: "Save ~30% vs monthly USD catalogue",
    features: [
      "Everything in Pro Monthly",
      "Annual billing",
      "Customer portal",
    ],
  },
];

export const FREE_PLAN_FEATURES = [
  "Text Behind Image core editor (no account required)",
  "Remove Background: auto subject + transparent preview",
  "Basic PNG / JPEG / WebP export",
  "Selected fonts & core presets",
  "Basic customization",
];

export function resolveDisplayPrice(
  plan: PlanDefinition,
  country: BillingCountry
): LocalizedPrice {
  if (country === "IN") return plan.indiaInr;
  return plan.baseUsd;
}

export function resolveDodoProductId(planKey: PlanKey): string | null {
  const map: Record<PlanKey, string | undefined> = {
    pro_monthly: process.env.DODO_PRODUCT_ID_PRO_MONTHLY,
    pro_yearly: process.env.DODO_PRODUCT_ID_PRO_YEARLY,
  };
  return map[planKey] || null;
}

export function isPlanKey(value: unknown): value is PlanKey {
  return value === "pro_monthly" || value === "pro_yearly";
}

export function isLiveCheckoutEnabled() {
  return process.env.DODO_LIVE_CHECKOUT_ENABLED === "true";
}
