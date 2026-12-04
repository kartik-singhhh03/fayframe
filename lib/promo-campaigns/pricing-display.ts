import {
  FAYFRAME_PLANS,
  resolveDodoProductId,
  type PlanKey,
} from "@/lib/billing/plans";
import type {
  PromoDiscountType,
  PromoEligiblePlan,
} from "@/lib/promo-campaigns/types";

function planByKey(key: PlanKey) {
  return FAYFRAME_PLANS.find((p) => p.key === key)!;
}

/**
 * Derive catalogue display prices from authoritative FAYFRAME_PLANS.
 * Never trusts admin-typed amounts as payment proof.
 */
export function deriveCampaignPriceLabels(input: {
  eligiblePlan: PromoEligiblePlan;
  discountType: PromoDiscountType;
  discountValue: number | null;
}): { original: string; discounted: string | null; plans: PlanKey[] } {
  const plans: PlanKey[] =
    input.eligiblePlan === "pro_both"
      ? ["pro_monthly", "pro_yearly"]
      : input.eligiblePlan === "pro_yearly"
        ? ["pro_yearly"]
        : ["pro_monthly"];

  const primary = planByKey(plans[0]);
  const original = primary.baseUsd.display;

  if (input.discountType === "none" || !input.discountValue) {
    return { original, discounted: null, plans };
  }

  const amount = primary.baseUsd.amount;
  let next = amount;
  if (input.discountType === "percentage") {
    next = amount * (1 - Number(input.discountValue) / 100);
  } else if (input.discountType === "fixed") {
    next = Math.max(0, amount - Number(input.discountValue));
  }

  return { original, discounted: `$${next.toFixed(2)}`, plans };
}

export function resolveEligibleProductIds(
  eligiblePlan: PromoEligiblePlan
): string[] {
  const keys: PlanKey[] =
    eligiblePlan === "pro_both"
      ? ["pro_monthly", "pro_yearly"]
      : eligiblePlan === "pro_yearly"
        ? ["pro_yearly"]
        : ["pro_monthly"];
  return keys
    .map((k) => resolveDodoProductId(k))
    .filter((id): id is string => Boolean(id));
}
