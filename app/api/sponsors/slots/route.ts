import { NextResponse } from "next/server";
import { listSlotsPublic, releaseExpiredHolds } from "@/lib/sponsors/service";
import type { BillingCountry } from "@/lib/billing/plans";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    await releaseExpiredHolds();
    const url = new URL(req.url);
    const country = (url.searchParams.get("country") || "OTHER") as BillingCountry;
    const safe: BillingCountry =
      country === "IN" || country === "US" ? country : "OTHER";
    const slots = await listSlotsPublic(safe);
    return NextResponse.json({ slots });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load slots" },
      { status: 500 }
    );
  }
}
