import { NextResponse } from "next/server";
import { getPublicActiveCampaign } from "@/lib/promo-campaigns/service";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const path = searchParams.get("path") || "/";
    const campaign = await getPublicActiveCampaign({ path });
    return NextResponse.json(
      { campaign },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    // Fail closed — never invent a campaign or social proof.
    return NextResponse.json({ campaign: null }, { status: 200 });
  }
}
