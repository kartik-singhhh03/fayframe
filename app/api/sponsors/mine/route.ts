import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { serviceDb } from "@/lib/sponsors/service";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = createRouteHandlerClient({ cookies });
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const db = serviceDb();
  const { data: applications, error } = await db
    .from("sponsor_applications")
    .select(
      "id,brand_name,tagline,slot_number,application_status,logo_public_url,rejection_reason,campaign_end"
    )
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const ids = (applications || []).map((a) => a.id);
  const stats: Record<string, { impressions: number; clicks: number }> = {};
  if (ids.length) {
    const { data: rows } = await db
      .from("sponsor_daily_stats")
      .select("sponsor_application_id,impressions,clicks")
      .in("sponsor_application_id", ids);
    for (const row of rows || []) {
      const id = row.sponsor_application_id as string;
      if (!stats[id]) stats[id] = { impressions: 0, clicks: 0 };
      stats[id].impressions += row.impressions || 0;
      stats[id].clicks += row.clicks || 0;
    }
  }

  return NextResponse.json({ applications: applications || [], stats });
}
