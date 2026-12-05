import {
  canLoadGa,
  getGaMeasurementId,
  isAnalyticsExcludedPath,
  sanitizeAnalyticsPath,
} from "./config";
import { readConsent } from "./consent";

type EventParams = Record<
  string,
  string | number | boolean | null | undefined
>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const BLOCKED_PARAM_KEYS = new Set([
  "email",
  "phone",
  "full_name",
  "name",
  "username",
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "password",
  "image",
  "image_url",
  "image_src",
  "image_data",
  "filename",
  "file_name",
  "url",
  "destination_url",
  "text",
  "raw_text",
  "canvas",
  "canvas_data",
  "user_id",
  "userid",
  "customer_email",
  "card",
  "address",
  "lat",
  "lng",
  "latitude",
  "longitude",
  "gps",
]);

function scrubParams(params?: EventParams): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!params) return out;
  for (const [key, value] of Object.entries(params)) {
    if (value == null) continue;
    const normalized = key.toLowerCase();
    if (BLOCKED_PARAM_KEYS.has(normalized)) continue;
    if (
      /(_email|email_|_phone|phone_|_token|token_|password|image_url|file_name|filename|raw_text|canvas_data)$/i.test(
        key
      )
    ) {
      continue;
    }
    if (typeof value === "string") {
      if (value.includes("@") || value.length > 120) continue;
      out[key] = value;
    } else {
      out[key] = value;
    }
  }
  return out;
}

export function analyticsAllowed(): boolean {
  if (!canLoadGa()) return false;
  if (typeof window === "undefined") return false;
  const consent = readConsent();
  return consent.decided && consent.analytics === true;
}

export function track(eventName: string, params?: EventParams): void {
  if (!analyticsAllowed()) return;
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  const path = window.location.pathname;
  if (isAnalyticsExcludedPath(path)) return;
  window.gtag("event", eventName, scrubParams(params));
}

export function trackPageView(pathname: string, search = ""): void {
  if (!analyticsAllowed()) return;
  if (typeof window === "undefined" || typeof window.gtag !== "function") return;
  if (isAnalyticsExcludedPath(pathname)) return;
  const id = getGaMeasurementId();
  if (!id) return;
  const page_path = sanitizeAnalyticsPath(pathname, search);
  window.gtag("event", "page_view", {
    page_path,
    page_title: document.title.slice(0, 120),
  });
}

export type { EventParams };
