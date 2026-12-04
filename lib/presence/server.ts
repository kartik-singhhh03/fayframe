import { createHash } from "crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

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
  sessionKey: string
): Promise<{ ok: boolean; error?: string }> {
  const { error } = await supabase.rpc("presence_heartbeat", {
    p_session_key: sessionKey,
  });
  if (error) return { ok: false, error: error.message };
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
