import { getSponsorLaunchDiscountCode } from "@/lib/sponsors/pricing";
import type {
  PromoCampaignInput,
  PromoDiscountType,
  PromoEligiblePlan,
} from "@/lib/promo-campaigns/types";

const HTTPS_OR_PATH = /^(https:\/\/[^\s]+|\/[A-Za-z0-9\-._~:/?#[\]@!$&'()*+,;=%]*)$/;

export function validatePromoName(name: string): string | null {
  const v = (name || "").trim();
  if (!v) return "Campaign name is required";
  if (v.length > 80) return "Campaign name is too long";
  return null;
}

export function validatePromoHeadline(headline: string): string | null {
  const v = (headline || "").trim();
  if (!v) return "Headline is required";
  if (v.length > 120) return "Headline is too long";
  return null;
}

export function validatePromoCtaUrl(url: string): string | null {
  const v = (url || "").trim();
  if (!v) return "CTA URL is required";
  if (!HTTPS_OR_PATH.test(v)) return "CTA URL must be https:// or a site path";
  if (/^(javascript|data|vbscript):/i.test(v)) return "Unsafe CTA URL";
  return null;
}

export function validatePromoSchedule(
  startsAt: string | null | undefined,
  endsAt: string | null | undefined
): string | null {
  if (!startsAt || !endsAt) return null;
  const a = Date.parse(startsAt);
  const b = Date.parse(endsAt);
  if (Number.isNaN(a) || Number.isNaN(b)) return "Invalid schedule datetime";
  if (a >= b) return "Start must be before end";
  return null;
}

export function validatePromoDiscount(input: {
  discountType: PromoDiscountType;
  discountValue: number | null | undefined;
  discountCode: string | null | undefined;
}): string | null {
  const type = input.discountType || "none";
  const code = (input.discountCode || "").trim();
  const sponsorCode = (getSponsorLaunchDiscountCode() || "").trim().toUpperCase();

  if (code && sponsorCode && code.toUpperCase() === sponsorCode) {
    return `${sponsorCode} is sponsorship-only and cannot be applied to Pro campaigns`;
  }
  if (code.toUpperCase() === "FAYFRAMEFIRST") {
    return "FAYFRAMEFIRST is sponsorship-only and cannot be applied to Pro campaigns";
  }

  if (type === "none") {
    if (code) return "Clear the promo code when discount type is none";
    return null;
  }

  const value = Number(input.discountValue);
  if (!Number.isFinite(value) || value <= 0) {
    return "Discount amount must be greater than zero";
  }
  if (type === "percentage" && value > 100) {
    return "Percentage discount cannot exceed 100";
  }
  if (!code) return "Promo code is required for percentage/fixed discounts";
  if (!/^[A-Z0-9_-]{3,40}$/i.test(code)) {
    return "Promo code format is invalid";
  }
  return null;
}

export function validatePromoInput(input: PromoCampaignInput): string | null {
  return (
    validatePromoName(input.name) ||
    validatePromoHeadline(input.headline) ||
    validatePromoCtaUrl(input.ctaUrl || "/pricing") ||
    validatePromoSchedule(input.startsAt, input.endsAt) ||
    validatePromoDiscount({
      discountType: input.discountType || "none",
      discountValue: input.discountValue,
      discountCode: input.discountCode,
    })
  );
}

export function isEligiblePlan(v: unknown): v is PromoEligiblePlan {
  return v === "pro_monthly" || v === "pro_yearly" || v === "pro_both";
}
