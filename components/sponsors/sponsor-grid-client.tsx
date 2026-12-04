"use client";

import { useEffect, useMemo, useState } from "react";
import SponsorShowcase from "@/components/sponsors/sponsor-showcase";
import { SLOT_COUNT, SPONSOR_PRICING } from "@/lib/sponsors/pricing";
import {
  countAvailableShowcaseSlots,
  type ShowcaseSlot,
} from "@/lib/sponsors/showcase-inventory";

/**
 * Client fallback used where SSR slots are unavailable.
 * Prefer the server `SponsorGrid` on the homepage.
 */
export default function SponsorGridClient() {
  const [slots, setSlots] = useState<ShowcaseSlot[]>([]);
  const [country, setCountry] = useState<"IN" | "OTHER">("OTHER");

  useEffect(() => {
    fetch("/api/geo")
      .then((r) => r.json())
      .then((d) => {
        if (d?.country === "IN") setCountry("IN");
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/sponsors/slots?country=${country}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setSlots(Array.isArray(d.slots) ? d.slots : []);
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      });
    return () => {
      cancelled = true;
    };
  }, [country]);

  const displaySlots = useMemo(() => {
    if (slots.length) return slots;
    const pricing = country === "IN" ? SPONSOR_PRICING.inr : SPONSOR_PRICING.usd;
    return Array.from({ length: SLOT_COUNT }, (_, i) => ({
      slotNumber: i + 1,
      status: "available" as const,
      heldUntil: null,
      priceLabel: `${pricing.introDisplay} first month`,
      active: null,
      house: null,
    }));
  }, [slots, country]);

  const pricing = country === "IN" ? SPONSOR_PRICING.inr : SPONSOR_PRICING.usd;
  const availableCount = countAvailableShowcaseSlots(displaySlots);

  return (
    <SponsorShowcase
      slots={displaySlots}
      availableCount={availableCount}
      totalSlots={SLOT_COUNT}
      introPriceLabel={`${pricing.introDisplay} first month`}
      seasonalTheme="none"
    />
  );
}
