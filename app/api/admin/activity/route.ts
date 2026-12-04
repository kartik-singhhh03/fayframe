import { NextRequest, NextResponse } from "next/server";
import { requireSponsorAdmin } from "@/lib/admin/require-admin";
import {
  getActivityDisplayMode,
  setActivityDisplayMode,
} from "@/lib/house-promotions/service";
import type { ActivityDisplayMode } from "@/lib/house-promotions/types";
import {
  createPresenceSupabase,
  fetchActivePresenceBreakdown,
} from "@/lib/presence/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const mode = await getActivityDisplayMode();
  const supabase = createPresenceSupabase();
  if (!supabase) {
    return NextResponse.json({
      available: false,
      mode,
      error: "Presence database unavailable",
      definition:
        "Active visitors = unique hashed browser visitor keys with a heartbeat in the last 5 minutes.",
      updatedAt: new Date().toISOString(),
    });
  }

  const breakdown = await fetchActivePresenceBreakdown(supabase);
  if (!breakdown.ok) {
    return NextResponse.json({
      available: false,
      mode,
      error: breakdown.error || "Count failed",
      definition:
        "Active visitors = unique hashed browser visitor keys with a heartbeat in the last 5 minutes.",
      updatedAt: new Date().toISOString(),
    });
  }

  return NextResponse.json({
    available: true,
    mode,
    total: breakdown.total,
    authenticated: breakdown.authenticated,
    anonymous: breakdown.anonymous,
    definition:
      "Active visitors = unique hashed browser visitor keys with a heartbeat in the last 5 minutes. Multiple devices may count separately.",
    updatedAt: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { mode?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const mode = body.mode;
  if (mode !== "demo_preview" && mode !== "live_count") {
    return NextResponse.json(
      { error: "mode must be demo_preview or live_count" },
      { status: 400 }
    );
  }

  try {
    await setActivityDisplayMode(mode as ActivityDisplayMode, {
      id: admin.id,
      email: admin.email,
    });
    return NextResponse.json({ ok: true, mode });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to save mode" },
      { status: 500 }
    );
  }
}
