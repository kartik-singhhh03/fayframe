import { NextRequest, NextResponse } from "next/server";
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { rateLimit } from "@/lib/billing/rate-limit";
import { shouldRejectPresenceTraffic } from "@/lib/presence/bots";
import {
  createPresenceSupabase,
  hashSessionId,
  issueVisitorToken,
  upsertPresenceHeartbeat,
  verifyVisitorToken,
  VISITOR_COOKIE,
  visitorCookieOptions,
} from "@/lib/presence/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const ua = req.headers.get("user-agent");
  const host =
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    null;

  const rejected = shouldRejectPresenceTraffic({ userAgent: ua, host });
  if (rejected.reject) {
    return NextResponse.json({ ok: true, counted: false, reason: rejected.reason });
  }

  // Prefer signed HttpOnly cookie; accept body sessionId only to migrate legacy clients.
  let rawId = verifyVisitorToken(req.cookies.get(VISITOR_COOKIE)?.value);
  let issuedNew = false;

  if (!rawId) {
    let body: unknown = null;
    try {
      body = await req.json();
    } catch {
      body = null;
    }
    const legacy =
      body && typeof body === "object" && "sessionId" in body
        ? (body as { sessionId: unknown }).sessionId
        : null;
    if (
      typeof legacy === "string" &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        legacy
      )
    ) {
      rawId = legacy.toLowerCase();
    }
  }

  if (!rawId) {
    rawId = crypto.randomUUID();
    issuedNew = true;
  }

  const sessionKey = hashSessionId(rawId);
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const sessionLimit = rateLimit({
    key: `presence:hb:session:${sessionKey}`,
    limit: 4,
    windowMs: 60_000,
  });
  const ipLimit = rateLimit({
    key: `presence:hb:ip:${ip}`,
    limit: 30,
    windowMs: 60_000,
  });

  if (!sessionLimit.ok || !ipLimit.ok) {
    const res = NextResponse.json(
      { ok: true, counted: false, reason: "rate_limited" },
      { status: 429 }
    );
    res.cookies.set(VISITOR_COOKIE, issueVisitorToken(rawId), visitorCookieOptions());
    return res;
  }

  let isAuthenticated = false;
  try {
    const supabaseAuth = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabaseAuth.auth.getSession();
    isAuthenticated = !!session?.user;
  } catch {
    isAuthenticated = false;
  }

  const supabase = createPresenceSupabase();
  if (!supabase) {
    const res = NextResponse.json({ ok: false, unavailable: true }, { status: 503 });
    res.cookies.set(VISITOR_COOKIE, issueVisitorToken(rawId), visitorCookieOptions());
    return res;
  }

  const result = await upsertPresenceHeartbeat(supabase, sessionKey, isAuthenticated);
  if (!result.ok) {
    const res = NextResponse.json(
      { ok: false, unavailable: true },
      { status: 503 }
    );
    res.cookies.set(VISITOR_COOKIE, issueVisitorToken(rawId), visitorCookieOptions());
    return res;
  }

  const res = NextResponse.json({
    ok: true,
    counted: true,
    issuedNew,
  });
  // Always refresh cookie; server owns identity (never trust client last_seen_at).
  res.cookies.set(VISITOR_COOKIE, issueVisitorToken(rawId), visitorCookieOptions());
  return res;
}
