import { createServiceSupabase } from "@/lib/billing/entitlements";
import type { PromoPurchaseMetric } from "@/lib/promo-campaigns/types";

/**
 * Verified purchase social proof.
 *
 * Rules:
 * - Never invent counts.
 * - Exclude Test Mode environments (DODO_PAYMENTS_ENVIRONMENT !== live_mode).
 * - Admin cannot override with a fabricated number.
 * - Returns null when the metric cannot be validated → public UI hides the element.
 */
export async function resolvePurchaseSocialProof(input: {
  metricType: PromoPurchaseMetric;
  campaignStartsAt: string | null;
  campaignEndsAt: string | null;
}): Promise<{ count: number; labelSuffix: string } | null> {
  const envMode = process.env.DODO_PAYMENTS_ENVIRONMENT || "test_mode";
  if (envMode !== "live_mode") {
    // Spec: exclude Test Mode payments — hide social proof entirely in test_mode.
    return null;
  }

  const supabase = createServiceSupabase();

  if (input.metricType === "active_pro_subscribers") {
    const { count, error } = await supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("paid", true)
      .eq("billing_provider", "dodo")
      .in("subscription_status", ["active", "trialing"]);

    if (error) return null;
    const n = count ?? 0;
    if (n <= 0) return null;
    return {
      count: n,
      labelSuffix: "creators have upgraded to Fayframe Pro",
    };
  }

  // Unique successful Pro grant events in campaign window (deduped by user_id).
  const starts = input.campaignStartsAt || new Date(0).toISOString();
  const ends = input.campaignEndsAt || new Date().toISOString();

  const { data, error } = await supabase
    .from("billing_events")
    .select("user_id, event_type, payload, processed_at")
    .eq("provider", "dodo")
    .in("event_type", [
      "payment.succeeded",
      "subscription.active",
      "subscription.renewed",
    ])
    .gte("processed_at", starts)
    .lte("processed_at", ends)
    .not("user_id", "is", null);

  if (error || !data) return null;

  const users = new Set<string>();
  for (const row of data) {
    const uid = row.user_id as string | null;
    if (!uid) continue;
    const payload = row.payload as { data?: { livemode?: boolean }; livemode?: boolean } | null;
    // Prefer explicit livemode when present; otherwise rely on env live_mode gate above.
    const liveFlag = payload?.data?.livemode ?? payload?.livemode;
    if (liveFlag === false) continue;
    users.add(uid);
  }

  if (users.size <= 0) return null;
  return {
    count: users.size,
    labelSuffix: "creators upgraded during this offer",
  };
}
