"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Script from "next/script";
import { useConsent } from "@/components/analytics/consent-provider";
import {
  canLoadGa,
  getGaMeasurementId,
  isAnalyticsExcludedPath,
} from "@/lib/analytics/config";
import { toGtagConsent } from "@/lib/analytics/consent";
import { trackPageView } from "@/lib/analytics/track";

/**
 * Loads gtag only after analytics consent. No cookieless pings before choice.
 */
export default function GaRoot() {
  const { consent } = useConsent();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const measurementId = getGaMeasurementId();
  const loadedRef = useRef(false);
  const lastPathRef = useRef("");

  const shouldLoad =
    canLoadGa() &&
    consent.decided &&
    consent.analytics === true &&
    Boolean(measurementId) &&
    !isAnalyticsExcludedPath(pathname);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== "function") {
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    }
    // Defaults denied until/unless analytics is granted (Basic Consent Mode).
    window.gtag("consent", "default", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      wait_for_update: 500,
    });
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.gtag !== "function") {
      return;
    }
    window.gtag("consent", "update", toGtagConsent(consent));
  }, [consent]);

  useEffect(() => {
    if (!shouldLoad || !measurementId) return;
    if (!loadedRef.current) return;
    const search = searchParams?.toString()
      ? `?${searchParams.toString()}`
      : "";
    const key = `${pathname}${search}`;
    if (lastPathRef.current === key) return;
    lastPathRef.current = key;
    trackPageView(pathname, search);
  }, [shouldLoad, measurementId, pathname, searchParams]);

  if (!shouldLoad || !measurementId) return null;

  return (
    <>
      <Script
        id="ga4-gtag"
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
        onLoad={() => {
          loadedRef.current = true;
          if (typeof window.gtag !== "function") return;
          window.gtag("js", new Date());
          window.gtag("consent", "update", toGtagConsent(consent));
          window.gtag("config", measurementId, {
            anonymize_ip: true,
            send_page_view: false,
          });
          const search = searchParams?.toString()
            ? `?${searchParams.toString()}`
            : "";
          lastPathRef.current = `${pathname}${search}`;
          trackPageView(pathname, search);
        }}
      />
    </>
  );
}
