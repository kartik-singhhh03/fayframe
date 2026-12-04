import { createHash, randomUUID, createHmac, timingSafeEqual } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const VISITOR_COOKIE = "ff_vid";
const COOKIE_DAYS = 180;

export function hashSessionId(rawSessionId: string): string {
  return createHash("sha256").update(rawSessionId).digest("hex");
}

export function isValidRawSessionId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  );
}

function cookieSecret() {
  return (
    process.env.PRESENCE_COOKIE_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.CRON_SECRET ||
    "fayframe-presence-dev-secret"
  );
}

/** Signed first-party visitor token: uuid.hmac */
export function issueVisitorToken(rawId?: string): string {
  const id = (rawId || randomUUID()).toLowerCase();
  const sig = createHmac("sha256", cookieSecret()).update(id).digest("hex").slice(0, 32);
  return `${id}.${sig}`;
}

export function verifyVisitorToken(token: unknown): string | null {
  if (typeof token !== "string") return null;
  const [id, sig] = token.split(".");
  if (!isValidRawSessionId(id) || !sig || sig.length < 16) return null;
  const expected = createHmac("sha256", cookieSecret())
    .update(id.toLowerCase())
    .digest("hex")
    .slice(0, 32);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  return id.toLowerCase();
}

export function visitorCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: COOKIE_DAYS * 24 * 60 * 60,
  };
}

export function createPresenceSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    "";
  if (!url || !key || url.includes("YOUR_PROJECT")) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function upsertPresenceHeartbeat(
  supabase: SupabaseClient,
  sessionKey: string,
  isAuthenticated = false
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.rpc("presence_heartbeat", {
    p_session_key: sessionKey,
    p_is_authenticated: isAuthenticated,
  });
  if (error) {
    // Fallback to single-arg RPC if migration not applied yet
    const retry = await supabase.rpc("presence_heartbeat", {
      p_session_key: sessionKey,
    });
    if (retry.error) return { ok: false, error: retry.error.message };
  }
  return { ok: true };
}

export async function fetchActivePresenceCount(
  supabase: SupabaseClient
): Promise<{ ok: boolean; count?: number; error?: string }> {
  const { data, error } = await supabase.rpc("presence_active_count");
  if (error) return { ok: false, error: error.message };
  const count = typeof data === "number" ? data : Number(data);
  if (!Number.isFinite(count) || count < 0) {
    return { ok: false, error: "invalid count" };
  }
  return { ok: true, count: Math.floor(count) };
}

export async function fetchActivePresenceBreakdown(
  supabase: SupabaseClient
): Promise<{
  ok: boolean;
  total?: number;
  authenticated?: number;
  anonymous?: number;
  error?: string;
}> {
  const { data, error } = await supabase.rpc("presence_active_breakdown");
  if (!error && data) {
    const row = Array.isArray(data) ? data[0] : data;
    if (row && typeof row === "object") {
      const total = Number((row as { total?: number }).total);
      const authenticated = Number((row as { authenticated?: number }).authenticated);
      const anonymous = Number((row as { anonymous?: number }).anonymous);
      if (Number.isFinite(total)) {
        return {
          ok: true,
          total: Math.floor(total),
          authenticated: Math.floor(authenticated) || 0,
          anonymous: Math.floor(anonymous) || 0,
        };
      }
    }
  }

  const fallback = await fetchActivePresenceCount(supabase);
  if (!fallback.ok) return { ok: false, error: fallback.error || error?.message };
  return {
    ok: true,
    total: fallback.count,
    authenticated: 0,
    anonymous: fallback.count,
  };
}
