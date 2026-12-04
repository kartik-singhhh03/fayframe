import { NextResponse } from "next/server";
import { getActivityDisplayMode } from "@/lib/house-promotions/service";
import {
  createPresenceSupabase,
  fetchActivePresenceCount,
} from "@/lib/presence/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Public count endpoint.
 * In demo_preview mode this returns a flag so the client uses the animated preview
 * instead of exposing admin analytics. Live mode returns the real DB count only.
 */
export async function GET() {
  try {
    const mode = await getActivityDisplayMode();
    if (mode === "demo_preview") {
      return NextResponse.json({
        available: true,
        mode: "demo_preview",
        // Public clients must not treat this as a live count.
        count: null,
      });
    }

    const supabase = createPresenceSupabase();
    if (!supabase) {
      return NextResponse.json({
        available: false,
        mode: "live_count",
        count: null,
      });
    }

    const result = await fetchActivePresenceCount(supabase);
    if (!result.ok || result.count == null) {
      return NextResponse.json({
        available: false,
        mode: "live_count",
        count: null,
      });
    }

    return NextResponse.json({
      available: true,
      mode: "live_count",
      count: result.count,
    });
  } catch {
    return NextResponse.json({
      available: false,
      mode: "demo_preview",
      count: null,
    });
  }
}
