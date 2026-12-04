import { NextResponse } from "next/server";
import type { BillingCountry } from "@/lib/billing/plans";

export const dynamic = "force-dynamic";

/**
 * Trusted geo hint for marketing price display only.
 * Never used as the payment source of truth — Dodo resolves billing country.
 */
export async function GET(req: Request) {
  const headers = req.headers;
  const raw =
    headers.get("x-vercel-ip-country") ||
    headers.get("cf-ipcountry") ||
    headers.get("x-country-code") ||
    "";
  const code = raw.trim().toUpperCase();

  let country: BillingCountry = "OTHER";
  if (code === "IN") country = "IN";
  else if (code === "US") country = "US";

  return NextResponse.json({
    country,
    countryCode: code || null,
    note: "Display hint only. Checkout amounts are resolved by Dodo.",
  });
}
