"use client";

import { useEffect, useRef } from "react";
import {
  getAdSenseConfig,
  normalizeAdSenseSlot,
} from "@/lib/ads/adsense-config";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSenseSlotProps {
  /** Optional override; otherwise NEXT_PUBLIC_ADSENSE_SLOT. */
  slot?: string;
  format?: string;
  className?: string;
  /** Homepage landing placement only. */
  placement: "landing";
}

/**
 * Homepage Display Ad unit.
 *
 * Renders nothing (zero vertical space) unless ads are fully allowed to serve.
 * Does not invent publisher/slot IDs. Does not reserve min-height placeholders.
 */
export default function AdSenseSlot({
  slot,
  format = "auto",
  className,
  placement,
}: AdSenseSlotProps) {
  const config = getAdSenseConfig();
  const resolvedSlot =
    normalizeAdSenseSlot(slot) || config.slot;
  const canRender =
    config.canServeAds && Boolean(config.client) && Boolean(resolvedSlot);

  const insRef = useRef<HTMLModElement>(null);
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!canRender) return;
    if (typeof window === "undefined") return;
    const el = insRef.current;
    if (!el || pushedRef.current) return;
    // Avoid double-push on React Strict Mode remounts within the same element.
    if (el.dataset.adsInitialized === "1") {
      pushedRef.current = true;
      return;
    }
    el.dataset.adsInitialized = "1";
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers / already-filled / missing script are non-fatal.
    }
  }, [canRender, placement, resolvedSlot]);

  if (!canRender || !config.client || !resolvedSlot) {
    return null;
  }

  return (
    <aside
      className={`ff-adsense-slot ${className ?? ""}`.trim()}
      aria-label="Advertisement"
      data-ad-placement={placement}
    >
      <ins
        ref={insRef}
        className="adsbygoogle block"
        style={{ display: "block" }}
        data-ad-client={config.client}
        data-ad-slot={resolvedSlot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
