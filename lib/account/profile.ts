import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { profileIsPro } from "@/lib/billing/features";
import type { Profile } from "@/types";

export type AccountProfile = Profile & {
  email?: string | null;
  created_at?: string | null;
  provider?: string | null;
};

export function displayNameFromUser(user: User): string {
  const meta = user.user_metadata || {};
  return (
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    (user.email ? user.email.split("@")[0] : "") ||
    "Creator"
  );
}

export function avatarFromUser(user: User): string {
  const meta = user.user_metadata || {};
  return (
    (typeof meta.avatar_url === "string" && meta.avatar_url) ||
    (typeof meta.picture === "string" && meta.picture) ||
    ""
  );
}

export function providerFromUser(user: User): string {
  const identities = user.identities || [];
  const provider = identities[0]?.provider || user.app_metadata?.provider;
  if (provider === "google") return "Google";
  if (typeof provider === "string" && provider) return provider;
  return "Email";
}

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "F";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

/** Ensure a profiles row exists for the authenticated user (idempotent). */
export async function ensureProfileRow(
  supabase: SupabaseClient,
  user: User
): Promise<{ profile: AccountProfile | null; error?: string }> {
  const { data: existing, error: readError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (readError) {
    return { profile: null, error: readError.message };
  }

  if (existing) {
    return {
      profile: normalizeProfile(existing as Record<string, unknown>, user),
    };
  }

  const insert = {
    id: user.id,
    email: user.email || null,
    full_name: displayNameFromUser(user),
    avatar_url: avatarFromUser(user) || null,
  };

  const { data: created, error: insertError } = await supabase
    .from("profiles")
    .insert(insert)
    .select("*")
    .maybeSingle();

  if (insertError) {
    // Race: trigger may have created it
    const { data: again } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    if (again) {
      return {
        profile: normalizeProfile(again as Record<string, unknown>, user),
      };
    }
    return { profile: null, error: insertError.message };
  }

  return {
    profile: normalizeProfile(
      (created || insert) as Record<string, unknown>,
      user
    ),
  };
}

export function normalizeProfile(
  row: Record<string, unknown>,
  user?: User | null
): AccountProfile {
  const fullName =
    (typeof row.full_name === "string" && row.full_name) ||
    (user ? displayNameFromUser(user) : "") ||
    "";
  return {
    id: String(row.id),
    username: String(row.username || row.email || fullName || "user"),
    full_name: fullName,
    avatar_url:
      (typeof row.avatar_url === "string" && row.avatar_url) ||
      (user ? avatarFromUser(user) : "") ||
      "",
    images_generated:
      typeof row.images_generated === "number" ? row.images_generated : 0,
    paid: Boolean(row.paid),
    subscription_id: String(row.subscription_id || row.dodo_subscription_id || ""),
    billing_provider: (row.billing_provider as string) || null,
    dodo_customer_id: (row.dodo_customer_id as string) || null,
    dodo_subscription_id: (row.dodo_subscription_id as string) || null,
    dodo_product_id: (row.dodo_product_id as string) || null,
    subscription_status: (row.subscription_status as string) || null,
    subscription_plan: (row.subscription_plan as string) || null,
    billing_interval: (row.billing_interval as string) || null,
    current_period_start: (row.current_period_start as string) || null,
    current_period_end: (row.current_period_end as string) || null,
    cancel_at_period_end: Boolean(row.cancel_at_period_end),
    email:
      (typeof row.email === "string" && row.email) ||
      user?.email ||
      null,
    created_at: (row.created_at as string) || null,
    provider: user ? providerFromUser(user) : null,
  };
}

export function planLabel(profile: AccountProfile | null): "Pro" | "Free" {
  if (!profile) return "Free";
  return profileIsPro(profile) ? "Pro" : "Free";
}

export function statusLabel(profile: AccountProfile | null): string {
  if (!profile) return "Unavailable";
  if (profileIsPro(profile)) {
    if (profile.cancel_at_period_end) return "Cancels at period end";
    return profile.subscription_status || "active";
  }
  const status = (profile.subscription_status || "").toLowerCase();
  if (!status || status === "none") return "Free";
  return profile.subscription_status || "Free";
}
