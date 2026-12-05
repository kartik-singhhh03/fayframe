"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import type { PromoCampaignPublic } from "@/lib/promo-campaigns/types";
import { track } from "@/lib/analytics/track";
import { AnalyticsEvents } from "@/lib/analytics/events";

function setPromoOffset(px: number) {
  if (typeof document === "undefined") return;
  document.documentElement.style.setProperty(
    "--ff-promo-h",
    `${Math.max(0, Math.round(px))}px`
  );
}

function dismissKey(id: string) {
  return `ff_promo_dismiss_${id}`;
}

function isDismissed(campaign: PromoCampaignPublic) {
  if (typeof window === "undefined") return false;
  if (campaign.displayFrequency === "always") return false;
  if (campaign.displayFrequency === "once_per_session") {
    return sessionStorage.getItem(dismissKey(campaign.id)) === "1";
  }
  const raw = localStorage.getItem(dismissKey(campaign.id));
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as { until?: string };
    if (parsed.until && Date.parse(parsed.until) > Date.now()) return true;
    if (!parsed.until) return true;
  } catch {
    return raw === "1";
  }
  return false;
}

function persistDismiss(campaign: PromoCampaignPublic) {
  const payload = JSON.stringify({
    until: campaign.endsAt || null,
    at: new Date().toISOString(),
  });
  if (campaign.displayFrequency === "once_per_session") {
    sessionStorage.setItem(dismissKey(campaign.id), "1");
  } else {
    localStorage.setItem(dismissKey(campaign.id), payload);
  }
}

function useCountdown(endsAt: string | null, enabled: boolean) {
  const [remaining, setRemaining] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || !endsAt) {
      setRemaining(null);
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tick = () => {
      const ms = Date.parse(endsAt) - Date.now();
      if (ms <= 0) {
        setRemaining("Ended");
        return false;
      }
      const s = Math.floor(ms / 1000);
      const d = Math.floor(s / 86400);
      const h = Math.floor((s % 86400) / 3600);
      const m = Math.floor((s % 3600) / 60);
      const sec = s % 60;
      setRemaining(
        d > 0
          ? `${d}d ${h}h ${m}m`
          : `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
      );
      return true;
    };

    tick();
    if (reduced) return;
    const id = window.setInterval(() => {
      if (!tick()) window.clearInterval(id);
    }, 1000);
    return () => window.clearInterval(id);
  }, [endsAt, enabled]);
  return remaining;
}

export default function PromoBanner() {
  const pathname = usePathname() || "/";
  const [campaign, setCampaign] = useState<PromoCampaignPublic | null>(null);
  const [hidden, setHidden] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const countdown = useCountdown(
    campaign?.endsAt || null,
    Boolean(campaign?.showCountdown)
  );

  useEffect(() => {
    // Never show inside editor surfaces
    if (
      pathname.startsWith("/studio") ||
      pathname.startsWith("/remove-background") ||
      pathname.startsWith("/admin") ||
      pathname.startsWith("/api")
    ) {
      setCampaign(null);
      setHidden(true);
      setPromoOffset(0);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/promotions/active?path=${encodeURIComponent(pathname)}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        const next = (json.campaign || null) as PromoCampaignPublic | null;
        if (cancelled) return;
        if (!next || isDismissed(next)) {
          setCampaign(null);
          setHidden(true);
          setPromoOffset(0);
          return;
        }
        setCampaign(next);
        setHidden(false);
        track(AnalyticsEvents.campaign_impression, {
          campaign_id: next.id.slice(0, 36),
        });
        track(AnalyticsEvents.promo_banner_viewed, {
          campaign_id: next.id.slice(0, 36),
          placement: "promo_banner",
        });
        void fetch("/api/promotions/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            campaignId: next.id,
            eventType: "impression",
            path: pathname,
          }),
        });
      } catch {
        if (!cancelled) {
          setCampaign(null);
          setHidden(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (hidden || !campaign || !rootRef.current) {
      setPromoOffset(0);
      return;
    }
    const el = rootRef.current;
    const ro = new ResizeObserver(() => {
      setPromoOffset(el.getBoundingClientRect().height);
    });
    ro.observe(el);
    setPromoOffset(el.getBoundingClientRect().height);
    return () => {
      ro.disconnect();
      setPromoOffset(0);
    };
  }, [hidden, campaign]);

  const href = useMemo(() => {
    if (!campaign) return "/pricing";
    const base = campaign.ctaDeepLink || campaign.ctaUrl || "/pricing";
    if (base.startsWith("http")) return base;
    const url = new URL(base, "https://fayframe.com");
    url.searchParams.set("campaign", campaign.id);
    return `${url.pathname}${url.search}`;
  }, [campaign]);

  if (hidden || !campaign) return null;
  if (countdown === "Ended") return null;

  const onDismiss = () => {
    persistDismiss(campaign);
    setHidden(true);
    setPromoOffset(0);
    track(AnalyticsEvents.campaign_dismiss, {
      campaign_id: campaign.id.slice(0, 36),
    });
    void fetch("/api/promotions/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId: campaign.id,
        eventType: "dismiss",
        path: pathname,
      }),
    });
  };

  const onCta = () => {
    track(AnalyticsEvents.campaign_click, {
      campaign_id: campaign.id.slice(0, 36),
    });
    track(AnalyticsEvents.promo_banner_clicked, {
      campaign_id: campaign.id.slice(0, 36),
      placement: "promo_banner",
    });
    void fetch("/api/promotions/event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignId: campaign.id,
        eventType: "cta_click",
        path: pathname,
      }),
    });
  };

  return (
    <div
      ref={rootRef}
      className={`ff-promo-banner ff-promo-banner--${campaign.theme}`}
      data-campaign-id={campaign.id}
      role="region"
      aria-label="Promotional offer"
    >
      <div className="ff-promo-banner__inner">
        <div className="ff-promo-banner__copy">
          {campaign.badgeText ? (
            <span className="ff-promo-banner__badge">{campaign.badgeText}</span>
          ) : null}
          <p className="ff-promo-banner__headline">{campaign.headline}</p>
          {campaign.subtitle ? (
            <p className="ff-promo-banner__subtitle">{campaign.subtitle}</p>
          ) : null}
          <div className="ff-promo-banner__meta">
            {campaign.discountRedeemable && campaign.displayDiscountedPrice ? (
              <span className="ff-promo-banner__price">
                {campaign.displayOriginalPrice ? (
                  <s>{campaign.displayOriginalPrice}</s>
                ) : null}{" "}
                <strong>{campaign.displayDiscountedPrice}</strong>
                {campaign.discountCode ? (
                  <span className="ff-promo-banner__code">
                    {" "}
                    · code {campaign.discountCode}
                  </span>
                ) : null}
              </span>
            ) : null}
            {campaign.showCountdown && countdown ? (
              <span className="ff-promo-banner__countdown" aria-live="polite">
                Ends in {countdown}
              </span>
            ) : null}
            {campaign.showPurchaseSocialProof &&
            campaign.socialProofCount != null &&
            campaign.socialProofCount > 0 ? (
              <span className="ff-promo-banner__proof">
                {campaign.socialProofCount} {campaign.socialProofLabel}
              </span>
            ) : null}
          </div>
        </div>
        <div className="ff-promo-banner__actions">
          <Link
            href={href}
            className="ff-promo-banner__cta"
            target={campaign.ctaNewTab ? "_blank" : undefined}
            rel={campaign.ctaNewTab ? "noopener noreferrer" : undefined}
            onClick={onCta}
          >
            {campaign.ctaLabel}
          </Link>
          {campaign.dismissible ? (
            <button
              type="button"
              className="ff-promo-banner__dismiss"
              aria-label="Dismiss promotion"
              onClick={onDismiss}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
