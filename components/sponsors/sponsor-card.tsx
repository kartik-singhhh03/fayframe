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
};

type Variant = "desktop" | "mobile" | "compact";

/**
 * Shared production + preview renderer for sponsor placements.
 * Always shows a Sponsored disclosure. Clicks go through /go/sponsor/[id].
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
  useEffect(() => {
    if (preview || seen.current) return;
    seen.current = true;
    onImpression?.();
    // Fire-and-forget impression beacon
    void fetch("/api/sponsors/impression", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId: sponsor.id, placement }),
      keepalive: true,
    }).catch(() => undefined);
  }, [preview, sponsor.id, placement, onImpression]);

  const href = preview
    ? undefined
    : `/go/sponsor/${sponsor.id}?placement=${placement}`;

  const inner = (
    <>
      <span className="absolute left-2 top-2 text-[10px] font-semibold tabular-nums text-sage-dark/70">
        {String(sponsor.slotNumber).padStart(2, "0")}
      </span>
      <span className="absolute right-2 top-2 rounded bg-surface-sage px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-forest">
        Sponsored
      </span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={sponsor.logoUrl || "/placeholder-logo.png"}
        alt=""
        width={128}
        height={128}
        className={cn(
          "object-contain",
          variant === "mobile"
            ? "h-12 w-12 shrink-0 rounded-md"
            : "mx-auto h-16 w-16 rounded-lg"
        )}
      />
      <div className={cn(variant === "mobile" ? "min-w-0 text-left" : "text-center")}>
        <p className="truncate text-sm font-semibold text-forest">
          {sponsor.brandName || "Your brand"}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {sponsor.tagline || "Your tagline"}
        </p>
      </div>
    </>
  );

  const shellClass = cn(
    "relative flex overflow-hidden rounded-xl border border-border bg-white shadow-sm transition hover:border-sage",
    variant === "mobile"
      ? "min-h-[4.5rem] items-center gap-3 px-3 py-2.5"
      : "min-h-[9.5rem] flex-col items-center justify-center gap-2 px-3 py-4",
    className
  );

  if (preview || !href) {
    return (
      <div className={shellClass} aria-label={`Sponsored preview ${sponsor.brandName}`}>
        {inner}
      </div>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="sponsored nofollow noopener noreferrer"
      className={shellClass}
      aria-label={`Sponsored: ${sponsor.brandName} — ${sponsor.tagline}`}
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
