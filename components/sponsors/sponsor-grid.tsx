import { headers } from "next/headers";
import SponsorShowcase from "@/components/sponsors/sponsor-showcase";
import {
  listEligibleHousePromotionsPublic,
  mergeHouseIntoSlots,
} from "@/lib/house-promotions/service";
import type { BillingCountry } from "@/lib/billing/plans";
import {
  getSponsorContactEmail,
  getSponsorLaunchDiscountCode,
  resolveSponsorPricing,
  SLOT_COUNT,
} from "@/lib/sponsors/pricing";
import { listSlotsPublic } from "@/lib/sponsors/service";
import { countAvailableShowcaseSlots } from "@/lib/sponsors/showcase-inventory";
import { getActiveSeasonalThemeId } from "@/lib/sponsors/seasonal-service";

function resolveCountryHint(): BillingCountry {
  try {
    const country = headers().get("x-vercel-ip-country");
    if (country === "IN") return "IN";
  } catch {
    /* headers() unavailable outside request */
  }
  return "OTHER";
}

export default async function SponsorGrid({
  country,
}: {
  country?: BillingCountry;
} = {}) {
  const billingCountry = country ?? resolveCountryHint();
  const pricing = resolveSponsorPricing(billingCountry);

  let slots: Awaited<ReturnType<typeof listSlotsPublic>> = [];
  try {
    slots = await listSlotsPublic(billingCountry);
  } catch {
    slots = Array.from({ length: SLOT_COUNT }, (_, i) => ({
      slotNumber: i + 1,
      status: "available" as const,
      heldUntil: null,
      priceLabel: `${pricing.introDisplay} first month`,
      active: null,
    }));
  }

  let house: Awaited<ReturnType<typeof listEligibleHousePromotionsPublic>> = [];
  try {
    house = await listEligibleHousePromotionsPublic();
  } catch (e) {
    console.error(
      "[SponsorGrid] house promotions load failed:",
      e instanceof Error ? e.message : e
    );
    house = [];
  }

  const merged = mergeHouseIntoSlots(slots, house);
  const availableCount = countAvailableShowcaseSlots(merged);
  const seasonalTheme = await getActiveSeasonalThemeId();
  // Only surface intro pricing when the launch offer code is configured.
  const introPriceLabel = getSponsorLaunchDiscountCode()
    ? `${pricing.introDisplay} first month`
    : "";

  return (
    <SponsorShowcase
      slots={merged}
      availableCount={availableCount}
      totalSlots={SLOT_COUNT}
      introPriceLabel={introPriceLabel}
      contactEmail={getSponsorContactEmail()}
      seasonalTheme={seasonalTheme}
    />
  );
}
