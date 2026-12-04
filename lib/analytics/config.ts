/** Public GA config — measurement ID is not a secret. */

export const CONSENT_VERSION = 1;
export const CONSENT_STORAGE_KEY = "ff_consent_v1";

export function isGaEnabled(): boolean {
  return process.env.NEXT_PUBLIC_GA_ENABLED === "true";
}

export function getGaMeasurementId(): string | null {
  const id = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "").trim();
  if (!id || !/^G-[A-Z0-9]+$/i.test(id)) return null;
  return id;
}

export function canLoadGa(): boolean {
  return isGaEnabled() && Boolean(getGaMeasurementId());
}

/** Paths that must never receive GA page_view / custom events. */
export function isAnalyticsExcludedPath(pathname: string): boolean {
  const p = pathname.split("?")[0] || "/";
  if (p.startsWith("/api")) return true;
  if (p.startsWith("/admin")) return true;
  if (p.startsWith("/auth")) return true;
  if (p.includes("/callback")) return true;
  if (p.startsWith("/go/")) return true;
  return false;
}

/** Strip potentially identifying query params from path reporting. */
export function sanitizeAnalyticsPath(pathname: string, search = ""): string {
  const base = pathname.split("?")[0] || "/";
  if (!search) return base;
  const params = new URLSearchParams(
    search.startsWith("?") ? search.slice(1) : search
  );
  const allow = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"];
  const kept = new URLSearchParams();
  for (const key of allow) {
    const v = params.get(key);
    if (v && v.length < 120) kept.set(key, v);
  }
  const q = kept.toString();
  return q ? `${base}?${q}` : base;
}
