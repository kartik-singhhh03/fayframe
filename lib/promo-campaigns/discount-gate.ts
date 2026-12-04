import { getSponsorLaunchDiscountCode } from "@/lib/sponsors/pricing";
import type { PromoCampaignRow } from "@/lib/promo-campaigns/types";

/**
 * Publishing / redeemability gate for campaign discounts.
 * Banner must not advertise a code that cannot be redeemed on Pro.
 */
export function evaluateDiscountGate(row: Pick<
  PromoCampaignRow,
  | "discount_type"
  | "discount_code"
  | "discount_verified"
  | "eligible_plan"
  | "eligible_product_id"
>): {
  ok: boolean;
  redeemable: boolean;
  reason: string | null;
  requiresVerification: boolean;
} {
  if (row.discount_type === "none") {
    return {
      ok: true,
      redeemable: false,
      reason: null,
      requiresVerification: false,
    };
  }

  const code = (row.discount_code || "").trim();
  if (!code) {
    return {
      ok: false,
      redeemable: false,
      reason: "Discount code missing",
      requiresVerification: true,
    };
  }

  const sponsor = (getSponsorLaunchDiscountCode() || "").trim().toUpperCase();
  if (
    code.toUpperCase() === "FAYFRAMEFIRST" ||
    (sponsor && code.toUpperCase() === sponsor)
  ) {
    return {
      ok: false,
      redeemable: false,
      reason: "Sponsorship-only discount cannot apply to Pro",
      requiresVerification: false,
    };
  }

  if (!row.discount_verified) {
    return {
      ok: false,
      redeemable: false,
      reason:
        "Discount not verified in Dodo for the selected Pro product — mark verified after confirming the code is active and product-compatible",
      requiresVerification: true,
    };
  }

  return {
    ok: true,
    redeemable: true,
    reason: null,
    requiresVerification: false,
  };
}

export function canPublishCampaign(row: PromoCampaignRow): {
  ok: boolean;
  reason: string | null;
} {
  const gate = evaluateDiscountGate(row);
  if (!gate.ok) {
    return { ok: false, reason: gate.reason };
  }
  if (row.show_countdown && !row.ends_at) {
    return {
      ok: false,
      reason: "Countdown requires a real campaign end datetime",
    };
  }
  return { ok: true, reason: null };
}
