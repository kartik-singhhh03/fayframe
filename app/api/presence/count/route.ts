import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/billing/rate-limit";
import { isLikelyBot } from "@/lib/presence/bots";
import {
  createPresenceSupabase,
  fetchActivePresenceCount,
} from "@/lib/presence/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const ua = req.headers.get("user-agent");
  if (isLikelyBot(ua)) {
    return NextResponse.json({ ok: true, count: 0, available: true });
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown";

  const limited = rateLimit({
    key: `presence:count:${ip}`,
    limit: 40,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { ok: false, available: false },
      { status: 429 }
    );
  }

  const supabase = createPresenceSupabase();
  if (!supabase) {
    return NextResponse.json({ ok: false, available: false }, { status: 503 });
  }

  const result = await fetchActivePresenceCount(supabase);
  if (!result.ok || result.count === undefined) {
    return NextResponse.json({ ok: false, available: false }, { status: 503 });
  }

  return NextResponse.json(
    { ok: true, available: true, count: result.count },
    {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    }
  );
}
