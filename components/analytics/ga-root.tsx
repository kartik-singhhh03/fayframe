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
 * Loads gtag.js only after analytics consent.
 * Consent Mode default is set earlier by ConsentModeBootstrap (beforeInteractive).
 */
export default function GaRoot() {
  const { consent } = useConsent();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const measurementId = getGaMeasurementId();
  const loadedRef = useRef(false);
  const configuredRef = useRef(false);
  const lastPathRef = useRef("");

  const shouldLoad =
    canLoadGa() &&
    consent.decided &&
    consent.analytics === true &&
    Boolean(measurementId) &&
    !isAnalyticsExcludedPath(pathname);

  // Keep gtag consent state in sync with banner / preferences (update only).
  useEffect(() => {
    if (typeof window === "undefined") return;
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== "function") {
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    }
    window.gtag("consent", "update", toGtagConsent(consent));
  }, [consent]);

  // SPA route changes after GA is configured.
  useEffect(() => {
    if (!shouldLoad || !measurementId) return;
    if (!loadedRef.current || !configuredRef.current) return;
    const search = searchParams?.toString()
      ? `?${searchParams.toString()}`
      : "";
    const key = `${pathname}${search}`;
    if (lastPathRef.current === key) return;
    lastPathRef.current = key;
    trackPageView(pathname, search);
  }, [shouldLoad, measurementId, pathname, searchParams]);

  // Withdrawal: stop treating the library as active for SPA pageviews.
  useEffect(() => {
    if (shouldLoad) return;
    loadedRef.current = false;
    configuredRef.current = false;
    lastPathRef.current = "";
  }, [shouldLoad]);

  if (!shouldLoad || !measurementId) return null;

  return (
    <Script
      id="ga4-gtag"
      src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
      strategy="afterInteractive"
      onLoad={() => {
        if (!measurementId) return;
        loadedRef.current = true;
        window.dataLayer = window.dataLayer || [];
        if (typeof window.gtag !== "function") {
          window.gtag = function gtag(...args: unknown[]) {
            window.dataLayer?.push(args);
          };
        }
        // Re-assert update from stored/banner state before config.
        window.gtag("consent", "update", toGtagConsent(consent));
        window.gtag("js", new Date());
        if (!configuredRef.current) {
          window.gtag("config", measurementId, {
            anonymize_ip: true,
            send_page_view: false,
          });
          configuredRef.current = true;
        }
        const search = searchParams?.toString()
          ? `?${searchParams.toString()}`
          : "";
        const key = `${pathname}${search}`;
        lastPathRef.current = key;
        trackPageView(pathname, search);
      }}
    />
  );
}
