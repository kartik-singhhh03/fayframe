import { createClient } from "@supabase/supabase-js";

export function createServiceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) {
    throw new Error("Supabase service credentials are not configured");
  }
  // Next.js App Router patches fetch() with a Data Cache. Supabase RPC/list
  // GETs were returning stale empty house_promotions results after activation.
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      fetch: (input: RequestInfo | URL, init?: RequestInit) =>
        fetch(input, {
          ...init,
          cache: "no-store",
        }),
    },
  });
}

export async function hasProcessedBillingEvent(eventId: string) {
  const supabase = createServiceSupabase();
  const { data } = await supabase
    .from("billing_events")
    .select("id")
    .eq("provider", "dodo")
    .eq("event_id", eventId)
    .maybeSingle();
  return Boolean(data);
}

export async function recordBillingEvent(input: {
  eventId: string;
  eventType: string;
  payload: unknown;
  userId?: string | null;
}) {
  const supabase = createServiceSupabase();
  const { error } = await supabase.from("billing_events").insert({
    provider: "dodo",
    event_id: input.eventId,
    event_type: input.eventType,
    payload: input.payload as object,
    user_id: input.userId || null,
  });
  if (error && !error.message.toLowerCase().includes("duplicate")) {
    throw error;
  }
}

export async function grantProEntitlement(input: {
  userId: string;
  dodoCustomerId?: string;
  dodoSubscriptionId?: string;
  dodoProductId?: string;
  plan?: string;
  interval?: string;
  status?: string;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
}) {
  const supabase = createServiceSupabase();
  const { error } = await supabase
    .from("profiles")
    .update({
      paid: true,
      billing_provider: "dodo",
      subscription_id: input.dodoSubscriptionId || null,
      dodo_customer_id: input.dodoCustomerId || null,
      dodo_subscription_id: input.dodoSubscriptionId || null,
      dodo_product_id: input.dodoProductId || null,
      subscription_status: input.status || "active",
      subscription_plan: input.plan || "pro",
      billing_interval: input.interval || null,
      current_period_start: input.currentPeriodStart || null,
      current_period_end: input.currentPeriodEnd || null,
      cancel_at_period_end: input.cancelAtPeriodEnd ?? false,
    })
    .eq("id", input.userId);

  if (error) throw error;
}

export async function revokeProEntitlement(input: {
  userId?: string;
  dodoSubscriptionId?: string;
  status?: string;
}) {
  const supabase = createServiceSupabase();
  let query = supabase.from("profiles").update({
    paid: false,
    subscription_status: input.status || "cancelled",
    cancel_at_period_end: false,
  });

  if (input.userId) {
    query = query.eq("id", input.userId);
  } else if (input.dodoSubscriptionId) {
    query = query.eq("dodo_subscription_id", input.dodoSubscriptionId);
  } else {
    throw new Error("revokeProEntitlement requires userId or dodoSubscriptionId");
  }

  const { error } = await query;
  if (error) throw error;
}

export function isEntitled(profile: { paid?: boolean | null; subscription_status?: string | null }) {
  if (profile.paid) return true;
  const status = (profile.subscription_status || "").toLowerCase();
  return status === "active" || status === "trialing";
}
