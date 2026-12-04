import { NextRequest, NextResponse } from "next/server";
import { assertCronAuthorized } from "@/lib/cron/auth";
import { runHousekeeping } from "@/lib/cron/housekeeping";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Daily Vercel Hobby housekeeping.
 * Does NOT drive ten-minute holds, public sponsor visibility, or Pro entitlements.
 * Authenticate with Authorization: Bearer $CRON_SECRET.
 */
export async function GET(req: NextRequest) {
  const auth = assertCronAuthorized(req);
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: auth.status });
  }

  try {
    const summary = await runHousekeeping();
    return NextResponse.json(
      {
        ok: summary.ok,
        skipped: summary.skipped,
        holdsReleased: summary.holdsReleased,
        expiredApplications: summary.expiredApplications,
        slotsReleased: summary.slotsReleased,
        presenceDeleted: summary.presenceDeleted,
        tempLogosCleared: summary.tempLogosCleared,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (e) {
    console.error(
      "cron housekeeping failed",
      e instanceof Error ? e.message : "unknown"
    );
    return NextResponse.json(
      { ok: false, error: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
