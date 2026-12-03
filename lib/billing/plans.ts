export type PlanKey = "starter_monthly" | "pro_monthly" | "pro_yearly";

export interface PlanDefinition {
  key: PlanKey;
  name: string;
  description: string;
  interval: "month" | "year";
  displayPriceInr: string;
  displayPriceUsd: string;
  features: string[];
  highlighted?: boolean;
}

/** UI-facing plans. Product IDs are resolved server-side only. */
export const FAYFRAME_PLANS: PlanDefinition[] = [
  {
    key: "starter_monthly",
    name: "Starter",
    description: "For creators shipping a few designs a week",
    interval: "month",
    displayPriceInr: "₹149",
    displayPriceUsd: "$6.99",
    features: [
      "Text Behind Image editor",
      "50 exports / month",
      "Core style presets",
      "No watermark",
    ],
  },
  {
    key: "pro_monthly",
    name: "Pro",
    description: "Unlimited Text Behind throughput",
    interval: "month",
    displayPriceInr: "₹299",
    displayPriceUsd: "$9.99",
    highlighted: true,
    features: [
      "Unlimited exports",
      "Premium typography styles",
      "Premium fonts & effects",
      "HD social export sizes",
      "Customer portal billing",
    ],
  },
  {
    key: "pro_yearly",
    name: "Pro Annual",
    description: "Best value — two months free",
    interval: "year",
    displayPriceInr: "₹2,499",
    displayPriceUsd: "$69",
    features: [
      "Everything in Pro",
      "Annual savings",
      "Early access Text Behind styles",
    ],
  },
];

export function resolveDodoProductId(planKey: PlanKey): string | null {
  const map: Record<PlanKey, string | undefined> = {
    starter_monthly: process.env.DODO_PRODUCT_ID_STARTER_MONTHLY,
    pro_monthly: process.env.DODO_PRODUCT_ID_PRO_MONTHLY,
    pro_yearly: process.env.DODO_PRODUCT_ID_PRO_YEARLY,
  };
  return map[planKey] || null;
}
