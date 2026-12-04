"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import type { SponsorPlacement } from "@/lib/sponsors/types";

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
    "relative overflow-hidden rounded-xl border border-border bg-white shadow-sm transition hover:border-sage",
    variant === "mobile"
      ? "min-h-[4.75rem] p-2.5"
      : "flex min-h-[9.5rem] flex-col items-center justify-center gap-2 px-3 py-4",
    className
  );

  const badgeClass = cn(
    "absolute right-2 top-2 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider",
    isHouse
      ? "bg-forest/10 text-forest"
      : "bg-surface-sage text-forest"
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
          alt={sponsor.logoAlt || ""}
          width={48}
          height={48}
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
        <span className="absolute left-2 top-2 text-[10px] font-semibold tabular-nums text-sage-dark/70">
          {slotLabel}
        </span>
        <span className={badgeClass}>{badge}</span>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={sponsor.logoUrl || "/placeholder-logo.png"}
          alt={sponsor.logoAlt || ""}
          width={128}
          height={128}
          className="mx-auto h-16 w-16 rounded-lg object-contain"
        />
        <div className="min-w-0 px-1 text-center">
          <p className="truncate text-sm font-semibold text-forest">{brand}</p>
          <p className="truncate text-xs text-muted-foreground">{tagline}</p>
        </div>
      </>
    );

  if (preview || !href) {
    return (
      <div
        className={shellClass}
        aria-label={`${badge} preview ${brand}`}
      >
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
    >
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
}: {
  slotNumber: number;
  priceLabel: string;
  selected?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        "relative flex min-h-[9.5rem] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed px-2 py-3 text-center transition",
        selected
          ? "border-forest bg-surface-sage ring-2 ring-forest/30"
          : "border-border bg-surface hover:border-sage",
        disabled && "cursor-not-allowed opacity-50"
      )}
    >
      <span className="absolute left-2 top-2 text-[10px] font-semibold tabular-nums text-sage-dark/70">
        {String(slotNumber).padStart(2, "0")}
      </span>
      <span className="text-2xl font-light text-sage">+</span>
      <span className="text-sm font-medium text-forest">Your brand</span>
      <span className="text-[11px] text-muted-foreground">{priceLabel}</span>
    </button>
  );
}
