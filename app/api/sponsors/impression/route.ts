import { NextResponse } from "next/server";
import { recordImpression } from "@/lib/sponsors/service";
import type { SponsorPlacement } from "@/lib/sponsors/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const applicationId = String(body.applicationId || "");
    const placement = (body.placement || "homepage") as SponsorPlacement;
    if (!applicationId) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }
    const safe: SponsorPlacement =
      placement === "studio" || placement === "remove_background"
        ? placement
        : "homepage";
    await recordImpression(applicationId, safe);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
