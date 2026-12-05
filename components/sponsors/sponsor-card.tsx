"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { SponsorPlacement } from "@/lib/sponsors/types";
import { track } from "@/lib/analytics/track";
import { AnalyticsEvents } from "@/lib/analytics/events";

export type SponsorCardData = {
  id: string;
  slotNumber: number;
  brandName: string;
  tagline: string;
  logoUrl: string;
  logoAlt?: string | null;
  /** Paid advertiser vs internal house promotion */
  source?: "paid" | "house";
  destinationUrl?: string;
};

type Variant = "desktop" | "mobile" | "compact";

/**
 * Shared production + preview renderer for sponsor placements.
 * Paid → SPONSORED. House → FEATURED BY FAYFRAME.
 */
export default function SponsorCard({
  sponsor,
  variant = "desktop",
  placement = "homepage",
  preview = false,
  className,
  onImpression,
}: {
  sponsor: SponsorCardData;
  variant?: Variant;
  placement?: SponsorPlacement;
  /** Preview mode — no tracking, no navigation */
  preview?: boolean;
  className?: string;
  onImpression?: () => void;
}) {
  const seen = useRef(false);
  const isHouse = sponsor.source === "house";

  useEffect(() => {
    if (preview || seen.current || isHouse) return;
    seen.current = true;
    onImpression?.();
    void fetch("/api/sponsors/impression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId: sponsor.id, placement }),
      keepalive: true,
    }).catch(() => undefined);
  }, [preview, sponsor.id, placement, onImpression, isHouse]);

  const href = preview
    ? undefined
    : isHouse
      ? sponsor.destinationUrl
      : `/go/sponsor/${sponsor.id}?placement=${placement}`;

  const slotLabel = String(sponsor.slotNumber).padStart(2, "0");
  const brand = sponsor.brandName || "Your brand";
  const tagline = sponsor.tagline || "Your tagline";
  const badge = isHouse ? "Featured by Fayframe" : "Sponsored";

  const shellClass = cn(
    "ff-sponsor-card relative overflow-hidden rounded-xl border border-border bg-white transition",
    "ff-sponsor-card--filled",
    isHouse ? "ff-sponsor-card--house" : "ff-sponsor-card--paid",
    variant === "mobile"
      ? "min-h-[4.75rem] p-2.5"
      : "flex min-h-[10.25rem] flex-col items-center justify-center gap-2 px-3 py-4",
    className
  );

  const badgeClass = cn(
    "absolute right-2 top-2 rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider",
    isHouse
      ? "bg-forest text-white"
      : "bg-surface-sage text-forest ring-1 ring-forest/10"
  );

  const inner =
    variant === "mobile" ? (
      <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1 pr-16">
        <span className="w-6 shrink-0 self-center text-center text-[10px] font-semibold tabular-nums leading-none text-sage-dark/70">
          {slotLabel}
        </span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={sponsor.logoUrl || "/placeholder-logo.png"}
          alt={sponsor.logoAlt || brand}
          width={48}
          height={48}
          loading="lazy"
          decoding="async"
          className="h-12 w-12 shrink-0 rounded-md object-contain"
        />
        <div className="min-w-0 text-left">
          <p className="truncate text-sm font-semibold leading-snug text-forest">
            {brand}
          </p>
          <p className="truncate text-xs leading-snug text-muted-foreground">
            {tagline}
          </p>
        </div>
        <span className={badgeClass}>{badge}</span>
      </div>
    ) : (
      <>
        <span className="absolute left-2.5 top-2.5 text-[10px] font-semibold tabular-nums text-sage-dark/70">
          {slotLabel}
        </span>
        <span className={badgeClass}>{badge}</span>
        <span className="ff-sponsor-card__sheen" aria-hidden="true" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={sponsor.logoUrl || "/placeholder-logo.png"}
          alt={sponsor.logoAlt || brand}
          width={128}
          height={128}
          loading="lazy"
          decoding="async"
          className="relative z-[1] mx-auto h-16 w-16 rounded-lg object-contain"
        />
        <div className="relative z-[1] min-w-0 px-1 text-center">
          <p className="truncate text-sm font-semibold text-forest">{brand}</p>
          <p className="truncate text-xs text-muted-foreground">{tagline}</p>
        </div>
      </>
    );

  const outline = (
    <span className="ff-sponsor-card__outline" aria-hidden="true" />
  );

  if (preview || !href) {
    return (
      <div className={shellClass} aria-label={`${badge} preview ${brand}`}>
        {outline}
        {inner}
      </div>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel={
        isHouse
          ? "noopener noreferrer"
          : "sponsored nofollow noopener noreferrer"
      }
      className={shellClass}
      aria-label={`${badge}: ${brand} — ${tagline}`}
      onClick={() => {
        if (isHouse) {
          track(AnalyticsEvents.house_promotion_clicked, {
            placement,
            slot_number: sponsor.slotNumber,
          });
        } else {
          track(AnalyticsEvents.sponsor_card_click, {
            placement,
            slot_number: sponsor.slotNumber,
          });
        }
      }}
    >
      {outline}
      {inner}
    </a>
  );
}

export function SponsorEmptySlot({
  slotNumber,
  priceLabel,
  selected,
  disabled,
  onSelect,
  href,
  premium = false,
}: {
  slotNumber: number;
  priceLabel: string;
  selected?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  /** When set, renders as a link (homepage showcase). */
  href?: string;
  premium?: boolean;
}) {
  const slotLabel = String(slotNumber).padStart(2, "0");
  const className = cn(
    "ff-sponsor-card ff-sponsor-card--empty relative flex w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-2 py-3 text-center transition",
    premium ? "min-h-[10.25rem]" : "min-h-[9.5rem]",
    selected
      ? "border-forest bg-surface-sage ring-2 ring-forest/30"
      : "border-border bg-surface/80 hover:border-sage",
    disabled && "cursor-not-allowed opacity-50",
    !disabled && href && "ff-sponsor-card--bookable"
  );

  const body = (
    <>
      <span className="ff-sponsor-card__outline" aria-hidden="true" />
      <span className="absolute left-2.5 top-2.5 text-[10px] font-semibold tabular-nums text-sage-dark/70">
        {slotLabel}
      </span>
      <span className="ff-sponsor-card__sheen" aria-hidden="true" />
      <span
        className="ff-sponsor-card__plus relative z-[1] flex h-9 w-9 items-center justify-center rounded-full border border-border/80 bg-white text-lg font-light leading-none text-sage"
        aria-hidden="true"
      >
        +
      </span>
      <span className="relative z-[1] text-sm font-semibold text-forest">
        Your brand here
      </span>
      <span className="relative z-[1] max-w-[11rem] text-[11px] leading-snug text-muted-foreground">
        Showcase your product
      </span>
      <span className="relative z-[1] text-[11px] font-medium text-sage-dark">
        {priceLabel}
      </span>
    </>
  );

  if (href && !disabled) {
    return (
      <Link
        href={href}
        className={className}
        aria-label={`Claim showcase slot ${slotLabel}. ${priceLabel}`}
      >
        {body}
      </Link>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={className}
      aria-label={`Showcase slot ${slotLabel}${selected ? ", selected" : ""}`}
    >
      {body}
    </button>
  );
}
