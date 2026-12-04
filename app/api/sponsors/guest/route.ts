import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/billing/rate-limit";
import {
  isSponsorTokenExpired,
  readSponsorAccessCookie,
  sponsorAccessTokensEqual,
} from "@/lib/sponsors/access-token";
import { serviceDb } from "@/lib/sponsors/service";

export const dynamic = "force-dynamic";

const SAFE_FIELDS =
  "id,brand_name,tagline,slot_number,application_status,logo_public_url,rejection_reason,requested_changes,payment_deadline,campaign_start,campaign_end,contact_email,destination_url,additional_notes,created_at,updated_at";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const applicationIdParam = url.searchParams.get("applicationId") || "";
    const cookieCreds = readSponsorAccessCookie();
    const applicationId =
      applicationIdParam || cookieCreds?.applicationId || "";
    const tokenHeader = req.headers.get("x-sponsor-access-token") || "";
    const token =
      tokenHeader ||
      (cookieCreds?.applicationId === applicationId ? cookieCreds.token : "");

    if (!applicationId || !token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limited = rateLimit({
      key: `sponsor-guest:${applicationId}`,
      limit: 30,
      windowMs: 60_000,
    });
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const db = serviceDb();
    const { data: row } = await db
      .from("sponsor_applications")
      .select(
        `${SAFE_FIELDS},access_token_hash,access_token_expires_at,sponsor_subscriptions(current_status,current_period_end,cancel_at_period_end),sponsor_payments(payment_status,refund_status,amount_minor,currency)`
      )
      .eq("id", applicationId)
      .maybeSingle();

    if (!row) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (isSponsorTokenExpired(row.access_token_expires_at)) {
      return NextResponse.json({ error: "Access expired" }, { status: 401 });
    }
    if (!sponsorAccessTokensEqual(token, row.access_token_hash)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const {
      access_token_hash: _h,
      access_token_expires_at: _e,
      ...safe
    } = row;

    return NextResponse.json({ application: safe });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed" },
      { status: 500 }
    );
  }
}
