import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { recordPromoEvent } from "@/lib/promo-campaigns/service";
import { rateLimit } from "@/lib/billing/rate-limit";

export const dynamic = "force-dynamic";

const ALLOWED = new Set([
  "impression",
  "cta_click",
  "dismiss",
  "checkout_start",
]);

function visitorHashFromCookie() {
  const raw = cookies().get("ff_vid")?.value || cookies().get("ff_promo")?.value;
  if (!raw) return null;
  return createHash("sha256").update(raw).digest("hex").slice(0, 32);
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const campaignId = String(body.campaignId || "");
    const eventType = String(body.eventType || "");
    if (!campaignId || !ALLOWED.has(eventType)) {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }

    const limited = rateLimit({
      key: `promo-event:${campaignId}:${eventType}`,
      limit: 40,
      windowMs: 60_000,
    });
    if (!limited.ok) {
      return NextResponse.json({ ok: true, limited: true });
    }

    const result = await recordPromoEvent({
      campaignId,
      eventType: eventType as "impression" | "cta_click" | "dismiss" | "checkout_start",
      visitorHash: visitorHashFromCookie(),
      path: body.path ? String(body.path) : null,
      meta: {},
    });
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
