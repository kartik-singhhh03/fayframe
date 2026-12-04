import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { absoluteAppUrl, getAppBaseUrl } from "@/lib/app-base-url";

export const SPONSOR_ACCESS_COOKIE = "ff_sponsor_access";
/** Default guest token lifetime: 90 days */
export const SPONSOR_TOKEN_TTL_MS = 90 * 24 * 60 * 60 * 1000;

export function generateSponsorAccessToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSponsorAccessToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function sponsorAccessTokensEqual(
  plainToken: string,
  storedHash: string | null | undefined
): boolean {
  if (!plainToken || !storedHash) return false;
  const a = Buffer.from(hashSponsorAccessToken(plainToken), "utf8");
  const b = Buffer.from(storedHash, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function sponsorTokenExpiryIso(from = Date.now()): string {
  return new Date(from + SPONSOR_TOKEN_TTL_MS).toISOString();
}

export function isSponsorTokenExpired(expiresAt: string | null | undefined): boolean {
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() < Date.now();
}

/** Cookie value format: `${applicationId}.${rawToken}` */
export function encodeSponsorAccessCookie(
  applicationId: string,
  rawToken: string
): string {
  return `${applicationId}.${rawToken}`;
}

export function decodeSponsorAccessCookie(
  value: string | undefined | null
): { applicationId: string; token: string } | null {
  if (!value) return null;
  const dot = value.indexOf(".");
  if (dot <= 0) return null;
  const applicationId = value.slice(0, dot);
  const token = value.slice(dot + 1);
  if (!applicationId || !token) return null;
  return { applicationId, token };
}

export function setSponsorAccessCookie(
  applicationId: string,
  rawToken: string,
  maxAgeSec = Math.floor(SPONSOR_TOKEN_TTL_MS / 1000)
) {
  const jar = cookies();
  jar.set(SPONSOR_ACCESS_COOKIE, encodeSponsorAccessCookie(applicationId, rawToken), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSec,
  });
}

export function clearSponsorAccessCookie() {
  const jar = cookies();
  jar.set(SPONSOR_ACCESS_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export function readSponsorAccessCookie(): {
  applicationId: string;
  token: string;
} | null {
  const jar = cookies();
  return decodeSponsorAccessCookie(jar.get(SPONSOR_ACCESS_COOKIE)?.value);
}

/** @deprecated Prefer getAppBaseUrl() — kept for call sites. */
export function siteOrigin(): string {
  return getAppBaseUrl();
}

/** One-time exchange URL — token in hash only (not query / referrer). */
export function buildGuestExchangeUrl(applicationId: string, rawToken: string): string {
  // Exchange page reads from hash client-side then POSTs.
  return absoluteAppUrl(
    `/advertise/status#${encodeURIComponent(`${applicationId}.${rawToken}`)}`
  );
}

/** Post-approval payment link — token in hash only (not query/referrer). */
export function buildApprovalPaymentUrl(
  applicationId: string,
  paymentToken: string
): string {
  return absoluteAppUrl(
    `/advertise/pay#${encodeURIComponent(`${applicationId}.${paymentToken}`)}`
  );
}

export function buildAdminReviewUrl(applicationId?: string): string {
  const path = applicationId
    ? `/admin/sponsors?application=${encodeURIComponent(applicationId)}`
    : "/admin/sponsors";
  return absoluteAppUrl(path);
}
