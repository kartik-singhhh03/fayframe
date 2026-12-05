"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import SponsorCard, { SponsorEmptySlot } from "@/components/sponsors/sponsor-card";
import SeasonalDecor from "@/components/sponsors/seasonal-decor";
import type { ShowcaseSlot } from "@/lib/sponsors/showcase-inventory";
import type { SeasonalThemeId } from "@/lib/sponsors/seasonal-theme";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics/track";
import { AnalyticsEvents } from "@/lib/analytics/events";

type Props = {
  slots: ShowcaseSlot[];
  availableCount: number;
  totalSlots: number;
  introPriceLabel: string;
  contactEmail?: string | null;
  seasonalTheme?: SeasonalThemeId;
};

function ShowcasePreview() {
  return (
    <div className="ff-sponsor-preview" aria-hidden="true">
      <div className="ff-sponsor-preview__glow" />
      <div className="ff-sponsor-preview__stack">
        <div className="ff-sponsor-preview__card ff-sponsor-preview__card--a">
          <span className="ff-sponsor-preview__badge">Sponsored</span>
          <span className="ff-sponsor-preview__mark" />
          <span className="ff-sponsor-preview__name">Your SaaS</span>
          <span className="ff-sponsor-preview__tag">Product tagline</span>
        </div>
        <div className="ff-sponsor-preview__card ff-sponsor-preview__card--b">
          <span className="ff-sponsor-preview__badge ff-sponsor-preview__badge--house">
            Featured
          </span>
          <span className="ff-sponsor-preview__mark ff-sponsor-preview__mark--alt" />
          <span className="ff-sponsor-preview__name">Partner brand</span>
          <span className="ff-sponsor-preview__tag">Seen by creators</span>
        </div>
        <div className="ff-sponsor-preview__card ff-sponsor-preview__card--c">
          <span className="ff-sponsor-preview__plus">+</span>
          <span className="ff-sponsor-preview__name">Open slot</span>
          <span className="ff-sponsor-preview__tag">Claim this frame</span>
        </div>
      </div>
    </div>
  );
}

export default function SponsorShowcase({
  slots,
  availableCount,
  totalSlots,
  introPriceLabel,
  contactEmail = null,
  seasonalTheme = "none",
}: Props) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const sync = () => {
      root.dataset.animPaused =
        document.visibilityState === "hidden" ? "true" : "false";
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    let fired = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (fired) return;
        if (!entries.some((e) => e.isIntersecting)) return;
        fired = true;
        track(AnalyticsEvents.sponsor_section_view, {
          placement: "homepage_sponsors",
          available_slots: availableCount,
        });
        io.disconnect();
      },
      { threshold: 0.25 }
    );
    io.observe(root);
    return () => io.disconnect();
  }, [availableCount]);

  const soldOut = availableCount <= 0;
  const waitlistHref = contactEmail
    ? `mailto:${contactEmail}?subject=${encodeURIComponent(
        "Fayframe sponsorship waitlist"
      )}`
    : "/advertise";

  return (
    <section
      ref={rootRef}
      className="ff-sponsor-showcase"
      id="sponsors"
      data-anim-paused="false"
      data-seasonal={seasonalTheme}
      aria-labelledby="sponsor-showcase-heading"
    >
      <div className="ff-sponsor-showcase__atmosphere" aria-hidden="true">
        <span className="ff-sponsor-showcase__orb ff-sponsor-showcase__orb--a" />
        <span className="ff-sponsor-showcase__orb ff-sponsor-showcase__orb--b" />
        <span className="ff-sponsor-showcase__orb ff-sponsor-showcase__orb--c" />
        <span className="ff-sponsor-showcase__spark ff-sponsor-showcase__spark--1" />
        <span className="ff-sponsor-showcase__spark ff-sponsor-showcase__spark--2" />
        <span className="ff-sponsor-showcase__spark ff-sponsor-showcase__spark--3" />
        <span className="ff-sponsor-showcase__sweep" />
        <SeasonalDecor theme={seasonalTheme} />
      </div>

      <div className="ff-section ff-sponsor-showcase__inner">
        <div className="ff-sponsor-showcase__intro">
          <div className="ff-sponsor-showcase__copy">
            <p className="ff-kicker ff-sponsor-showcase__reveal" style={{ ["--ff-delay" as string]: "0ms" }}>
              Fayframe Partners
            </p>
            <h2
              id="sponsor-showcase-heading"
              className="ff-sponsor-showcase__headline ff-sponsor-showcase__reveal"
              style={{ ["--ff-delay" as string]: "80ms" }}
            >
              Your product deserves to be seen.
            </h2>
            <p
              className="ff-sponsor-showcase__lede ff-sponsor-showcase__reveal"
              style={{ ["--ff-delay" as string]: "160ms" }}
            >
              Put your SaaS in the creator spotlight. Showcase your brand
              alongside products that inspire the next great creation.
            </p>

            <ul
              className="ff-sponsor-showcase__points ff-sponsor-showcase__reveal"
              style={{ ["--ff-delay" as string]: "220ms" }}
            >
              <li>Showcase your SaaS with logo, name, and tagline</li>
              <li>Link directly to your website</li>
              <li>Applications are reviewed before payment</li>
            </ul>

            <div
              className="ff-sponsor-showcase__actions ff-sponsor-showcase__reveal"
              style={{ ["--ff-delay" as string]: "280ms" }}
            >
              {soldOut ? (
                <a
                  href={waitlistHref}
                  className="ff-sponsor-showcase__cta"
                  onClick={() =>
                    track(AnalyticsEvents.advertise_cta_click, {
                      placement: "homepage_sponsors",
                      cta: "waitlist",
                    })
                  }
                >
                  Join the waitlist →
                </a>
              ) : (
                <Link
                  href="/advertise"
                  className="ff-sponsor-showcase__cta"
                  onClick={() =>
                    track(AnalyticsEvents.advertise_cta_click, {
                      placement: "homepage_sponsors",
                      cta: "get_featured",
                    })
                  }
                >
                  Get your brand featured →
                </Link>
              )}
              <Link
                href="/advertise"
                className="ff-sponsor-showcase__secondary"
                onClick={() =>
                  track(AnalyticsEvents.advertise_cta_click, {
                    placement: "homepage_sponsors",
                    cta: "explore",
                  })
                }
              >
                Explore sponsorship
              </Link>
            </div>

            <p
              className="ff-sponsor-showcase__inventory ff-sponsor-showcase__reveal"
              style={{ ["--ff-delay" as string]: "340ms" }}
              role="status"
            >
              {soldOut ? (
                <>All {totalSlots} showcase positions are currently filled.</>
              ) : (
                <>
                  Limited showcase placements available ·{" "}
                  <strong>
                    {availableCount} of {totalSlots}
                  </strong>{" "}
                  positions open
                  {introPriceLabel ? (
                    <>
                      {" "}
                      · from <strong>{introPriceLabel}</strong>
                    </>
                  ) : null}
                </>
              )}
            </p>
          </div>

          <div
            className="ff-sponsor-showcase__visual ff-sponsor-showcase__reveal"
            style={{ ["--ff-delay" as string]: "200ms" }}
          >
            <ShowcasePreview />
          </div>
        </div>

        <div className="ff-sponsor-showcase__grid" role="list">
          {slots.map((slot, index) => {
            const delay = `${Math.min(index * 45, 480)}ms`;
            const shellStyle = { ["--ff-delay" as string]: delay };

            if (slot.active) {
              return (
                <div
                  key={slot.slotNumber}
                  className="ff-sponsor-showcase__cell ff-sponsor-showcase__reveal"
                  style={shellStyle}
                  role="listitem"
                >
                  <SponsorCard
                    sponsor={{
                      id: slot.active.id,
                      slotNumber: slot.slotNumber,
                      brandName: slot.active.brandName,
                      tagline: slot.active.tagline,
                      logoUrl: slot.active.logoUrl,
                      source: "paid",
                    }}
                    placement="homepage"
                    className="ff-sponsor-card--premium"
                  />
                </div>
              );
            }

            if (slot.house) {
              return (
                <div
                  key={`house-${slot.slotNumber}-${slot.house.id}`}
                  className="ff-sponsor-showcase__cell ff-sponsor-showcase__reveal"
                  style={shellStyle}
                  role="listitem"
                >
                  <SponsorCard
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
                    className="ff-sponsor-card--premium ff-sponsor-card--house"
                  />
                </div>
              );
            }

            const bookable =
              slot.status === "available" || slot.status === "held";

            return (
              <div
                key={slot.slotNumber}
                className="ff-sponsor-showcase__cell ff-sponsor-showcase__reveal"
                style={shellStyle}
                role="listitem"
              >
                <SponsorEmptySlot
                  slotNumber={slot.slotNumber}
                  priceLabel={
                    bookable ? slot.priceLabel : slot.status.replace(/_/g, " ")
                  }
                  href={
                    bookable ? `/advertise?frame=${slot.slotNumber}` : undefined
                  }
                  disabled={!bookable}
                  premium
                />
              </div>
            );
          })}
        </div>

        {!soldOut && (
          <p className="ff-sponsor-showcase__footnote">
            Choose an open frame to start your sponsorship application. Approvals
            come first — you only pay after your placement is accepted.
          </p>
        )}
      </div>
    </section>
  );
}

export function ShowcaseSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("ff-sponsor-showcase__grid", className)} aria-hidden>
      {Array.from({ length: 12 }).map((_, i) => (
        <div key={i} className="ff-sponsor-card ff-sponsor-card--skeleton" />
      ))}
    </div>
  );
}
