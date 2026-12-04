import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/billing/rate-limit";
import {
  decodeSponsorAccessCookie,
  isSponsorTokenExpired,
  setSponsorAccessCookie,
  sponsorAccessTokensEqual,
} from "@/lib/sponsors/access-token";
import { serviceDb } from "@/lib/sponsors/service";

export const dynamic = "force-dynamic";

/**
 * Exchange a one-time bearer (from email hash fragment / body) for an HttpOnly cookie.
 * Never accepts tokens via query string.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const applicationId = String(body.applicationId || "");
    const accessToken = String(body.accessToken || "");
    const bundled = decodeSponsorAccessCookie(String(body.bundle || ""));
    const id = applicationId || bundled?.applicationId || "";
    const token = accessToken || bundled?.token || "";

    if (!id || !token) {
      return NextResponse.json({ error: "Missing credentials" }, { status: 400 });
    }

    const ip = req.headers.get("x-forwarded-for") || "anon";
    const limited = rateLimit({
      key: `sponsor-exchange:${ip}`,
      limit: 20,
      windowMs: 60_000,
    });
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
    }

    const db = serviceDb();
    const { data: row } = await db
      .from("sponsor_applications")
      .select("id,access_token_hash,access_token_expires_at")
      .eq("id", id)
      .maybeSingle();

    if (!row || isSponsorTokenExpired(row.access_token_expires_at)) {
      return NextResponse.json({ error: "Invalid or expired" }, { status: 401 });
    }
    if (!sponsorAccessTokensEqual(token, row.access_token_hash)) {
      return NextResponse.json({ error: "Invalid or expired" }, { status: 401 });
    }

    setSponsorAccessCookie(id, token);
    return NextResponse.json({ ok: true, applicationId: id });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Exchange failed" },
      { status: 500 }
    );
  }
}
