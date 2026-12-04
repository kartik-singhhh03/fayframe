import { NextResponse } from "next/server";
import { recordClick, serviceDb } from "@/lib/sponsors/service";
import type { SponsorPlacement } from "@/lib/sponsors/types";
import { validateDestinationUrl } from "@/lib/sponsors/validation";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  ctx: { params: { sponsorId: string } }
) {
  const id = ctx.params.sponsorId;
  const url = new URL(req.url);
  const placement = (url.searchParams.get("placement") ||
    "homepage") as SponsorPlacement;
  const safePlacement: SponsorPlacement =
    placement === "studio" || placement === "remove_background"
      ? placement
      : "homepage";

  const db = serviceDb();
  const { data: app } = await db
    .from("sponsor_applications")
    .select("id,destination_url,application_status,logo_public_url")
    .eq("id", id)
    .maybeSingle();

  if (
    !app ||
    app.application_status !== "active" ||
    !app.destination_url ||
    validateDestinationUrl(app.destination_url)
  ) {
    return NextResponse.redirect(new URL("/", req.url), 302);
  }

  try {
    await recordClick(app.id, safePlacement);
  } catch {
    // non-fatal
  }

  // Only redirect to the approved stored HTTPS URL — never open redirect.
  return NextResponse.redirect(app.destination_url, 302);
}
