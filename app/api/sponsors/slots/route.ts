import { NextResponse } from "next/server";
import {
  listEligibleHousePromotionsPublic,
  mergeHouseIntoSlots,
} from "@/lib/house-promotions/service";
import type { HousePromotionPublic } from "@/lib/house-promotions/types";
import { listSlotsPublic, releaseExpiredHolds } from "@/lib/sponsors/service";
import type { BillingCountry } from "@/lib/billing/plans";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    await releaseExpiredHolds();
    const url = new URL(req.url);
    const country = (url.searchParams.get("country") || "OTHER") as BillingCountry;
    const safe: BillingCountry =
      country === "IN" || country === "US" ? country : "OTHER";
    const slots = await listSlotsPublic(safe);
    let house: HousePromotionPublic[] = [];
    try {
      house = await listEligibleHousePromotionsPublic();
    } catch (e) {
      console.error(
        "[sponsors/slots] house promotions load failed:",
        e instanceof Error ? e.message : e
      );
      house = [];
    }
    const merged = mergeHouseIntoSlots(slots, house);
    return NextResponse.json(
      { slots: merged },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load slots" },
      { status: 500 }
    );
  }
}
