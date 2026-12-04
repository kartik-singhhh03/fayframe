import Link from "next/link";
import SponsorCard, { SponsorEmptySlot } from "@/components/sponsors/sponsor-card";
import {
  listEligibleHousePromotionsPublic,
  mergeHouseIntoSlots,
} from "@/lib/house-promotions/service";
import { listSlotsPublic } from "@/lib/sponsors/service";
import type { BillingCountry } from "@/lib/billing/plans";

export default async function SponsorGrid({
  country = "OTHER",
}: {
  country?: BillingCountry;
}) {
  let slots: Awaited<ReturnType<typeof listSlotsPublic>> = [];
  try {
    slots = await listSlotsPublic(country);
  } catch {
    slots = Array.from({ length: 12 }, (_, i) => ({
      slotNumber: i + 1,
      status: "available" as const,
      heldUntil: null,
      priceLabel: "Sponsor",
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

  return (
    <section className="ff-section border-t border-border" id="sponsors">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="ff-kicker">Sponsors</p>
          <h2 className="text-2xl md:text-4xl">Sponsors keep Fayframe free</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">
            Support Fayframe. Put your brand in front of creators using free
            creative tools.
          </p>
        </div>
        <Link
          href="/advertise"
          className="text-sm font-medium text-forest underline-offset-4 hover:underline"
        >
          Put your brand here →
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
        {merged.map((slot) => {
          if (slot.active) {
            return (
              <SponsorCard
                key={slot.slotNumber}
                sponsor={{
                  id: slot.active.id,
                  slotNumber: slot.slotNumber,
                  brandName: slot.active.brandName,
                  tagline: slot.active.tagline,
                  logoUrl: slot.active.logoUrl,
                  source: "paid",
                }}
                placement="homepage"
              />
            );
          }
          if (slot.house) {
            return (
              <SponsorCard
                key={`house-${slot.slotNumber}-${slot.house.id}`}
                sponsor={{
                  id: slot.house.id,
                  slotNumber: slot.slotNumber,
                  brandName: slot.house.brandName,
                  tagline: slot.house.tagline,
                  logoUrl: slot.house.logoUrl,
                  logoAlt: slot.house.logoAlt,
                  source: "house",
                  destinationUrl: slot.house.destinationUrl,
                }}
                placement="homepage"
              />
            );
          }
          return (
            <Link
              key={slot.slotNumber}
              href={`/advertise?frame=${slot.slotNumber}`}
            >
              <SponsorEmptySlot
                slotNumber={slot.slotNumber}
                priceLabel={
                  slot.status === "available" || slot.status === "held"
                    ? slot.priceLabel
                    : slot.status
                }
                disabled={!["available", "held"].includes(slot.status)}
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
