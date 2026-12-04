import { NextRequest, NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/billing/entitlements";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Hourly durable cleanup for expired sponsorships.
 * Authenticate with Authorization: Bearer $CRON_SECRET (Vercel Cron).
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const db = createServiceSupabase();
    const now = new Date().toISOString();

    const { data: expired, error } = await db
      .from("sponsor_applications")
      .update({
        application_status: "expired",
        updated_at: now,
      })
      .eq("application_status", "active")
      .lt("campaign_end", now)
      .select("id, slot_id");

    if (error) {
      return NextResponse.json({ ok: false, error: "update_failed" }, { status: 500 });
    }

    const slotIds = Array.from(
      new Set(
        (expired || [])
          .map((row) => row.slot_id)
          .filter((id): id is string => Boolean(id))
      )
    );

    for (const slotId of slotIds) {
      await db
        .from("sponsor_slots")
        .update({
          status: "available",
          current_application_id: null,
          held_until: null,
        })
        .eq("id", slotId)
        .eq("status", "active");
    }

    return NextResponse.json({
      ok: true,
      expiredApplications: expired?.length ?? 0,
      slotsReleased: slotIds.length,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  }
}
