import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/billing/rate-limit";
import { shouldRejectPresenceTraffic } from "@/lib/presence/bots";
import {
  createPresenceSupabase,
  hashSessionId,
  isValidRawSessionId,
  upsertPresenceHeartbeat,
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid json" }, { status: 400 });
  }

  const sessionId =
    body && typeof body === "object" && "sessionId" in body
      ? (body as { sessionId: unknown }).sessionId
      : null;

  if (!isValidRawSessionId(sessionId)) {
    return NextResponse.json({ error: "invalid session" }, { status: 400 });
  }

  const sessionKey = hashSessionId(sessionId.toLowerCase());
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
    return NextResponse.json(
      { ok: true, counted: false, reason: "rate_limited" },
      { status: 429 }
    );
  }

  const supabase = createPresenceSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false, unavailable: true }, { status: 503 });
  }

  const result = await upsertPresenceHeartbeat(supabase, sessionKey);
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, unavailable: true },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true, counted: true });
}
