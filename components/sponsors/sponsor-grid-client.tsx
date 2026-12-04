"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SponsorCard, { SponsorEmptySlot } from "@/components/sponsors/sponsor-card";
import type { SponsorSlotPublic } from "@/lib/sponsors/types";

export default function SponsorGridClient() {
  const [slots, setSlots] = useState<SponsorSlotPublic[]>([]);

  useEffect(() => {
    fetch("/api/sponsors/slots")
      .then((r) => r.json())
      .then((d) => setSlots(d.slots || []))
      .catch(() => setSlots([]));
  }, []);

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
        {(slots.length
          ? slots
          : Array.from({ length: 12 }, (_, i) => ({
              slotNumber: i + 1,
              status: "available" as const,
              heldUntil: null,
              priceLabel: "Sponsor",
              active: null,
            }))
        ).map((slot) =>
          slot.active ? (
            <SponsorCard
              key={slot.slotNumber}
              sponsor={{
                id: slot.active.id,
                slotNumber: slot.slotNumber,
                brandName: slot.active.brandName,
                tagline: slot.active.tagline,
                logoUrl: slot.active.logoUrl,
              }}
              placement="homepage"
            />
          ) : (
            <Link key={slot.slotNumber} href={`/advertise?frame=${slot.slotNumber}`}>
              <SponsorEmptySlot
                slotNumber={slot.slotNumber}
                priceLabel={slot.priceLabel}
                disabled={slot.status !== "available" && slot.status !== "held"}
              />
            </Link>
          )
        )}
      </div>
    </section>
  );
}
