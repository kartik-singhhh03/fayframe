"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSenseSlotProps {
  slot?: string;
  format?: string;
  className?: string;
  /** Content / SEO pages only — never beside upload/export controls. */
  placement: "landing" | "seo" | "tutorial" | "dashboard-rail";
}

/**
 * Preserves the existing AdSense publisher client while isolating placements
 * away from critical editor controls.
 */
export default function AdSenseSlot({
  slot,
  format = "auto",
  className,
  placement,
}: AdSenseSlotProps) {
  const client =
    process.env.NEXT_PUBLIC_ADSENSE_CLIENT || "ca-pub-1609710199882100";

  useEffect(() => {
    const nodes = document.querySelectorAll("ins.adsbygoogle");
    const uninitialized = Array.from(nodes).filter(
      (el) => !(el as HTMLElement).dataset.adsbygoogleStatus
    );
    if (uninitialized.length === 0) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers / already-filled slots / missing IDs are non-fatal.
    }
  }, [placement, slot]);

  if (placement === "dashboard-rail" && !slot) {
    return null;
  }

  return (
    <aside
      className={className}
      aria-label="Advertisement"
      data-ad-placement={placement}
    >
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={client}
        data-ad-slot={slot || ""}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
