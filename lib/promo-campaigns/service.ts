import { createServiceSupabase } from "@/lib/billing/entitlements";
import { resolveDodoProductId } from "@/lib/billing/plans";
import {
  canPublishCampaign,
  evaluateDiscountGate,
} from "@/lib/promo-campaigns/discount-gate";
import { deriveCampaignPriceLabels } from "@/lib/promo-campaigns/pricing-display";
import { resolvePurchaseSocialProof } from "@/lib/promo-campaigns/purchase-metrics";
import type {
  PromoCampaignInput,
  PromoCampaignPublic,
  PromoCampaignRow,
  PromoCampaignStatus,
} from "@/lib/promo-campaigns/types";
import { validatePromoInput } from "@/lib/promo-campaigns/validation";

function nowIso() {
  return new Date().toISOString();
}

export async function writePromoAudit(input: {
  campaignId?: string | null;
  adminUserId?: string | null;
  adminEmail?: string | null;
  action: string;
  detail?: Record<string, unknown>;
}) {
  const supabase = createServiceSupabase();
  await supabase.from("promo_campaign_audit_log").insert({
    campaign_id: input.campaignId || null,
    admin_user_id: input.adminUserId || null,
    admin_email: input.adminEmail || null,
    action: input.action,
    detail: input.detail || {},
  });
}

export function summarizePromoStatuses(rows: PromoCampaignRow[]) {
  const counts = {
    total: rows.length,
    draft: 0,
    scheduled: 0,
    active: 0,
    paused: 0,
    expired: 0,
    archived: 0,
  };
  for (const r of rows) {
    if (r.status in counts) {
      counts[r.status as keyof typeof counts] += 1;
    }
  }
  return counts;
}

/** Apply schedule-driven status transitions (server clock). */
export function resolveEffectiveStatus(
  row: PromoCampaignRow,
  at = new Date()
): PromoCampaignStatus {
  if (row.status === "archived" || row.status === "paused" || row.status === "draft") {
    return row.status;
  }
  const t = at.getTime();
  const starts = row.starts_at ? Date.parse(row.starts_at) : null;
  const ends = row.ends_at ? Date.parse(row.ends_at) : null;

  if (ends != null && t >= ends && row.auto_expire) return "expired";
  if (row.status === "expired") return "expired";

  if (row.status === "scheduled" || row.status === "active") {
    if (starts != null && t < starts) return "scheduled";
    if (ends != null && t >= ends) return "expired";
    if (row.auto_activate || row.status === "active") {
      if (starts == null || t >= starts) return "active";
    }
  }
  return row.status;
}

export function isCampaignEligibleNow(row: PromoCampaignRow, at = new Date()) {
  const effective = resolveEffectiveStatus(row, at);
  return effective === "active";
}

export async function listPromoCampaignsAdmin(): Promise<PromoCampaignRow[]> {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase
    .from("promo_campaigns")
    .select("*")
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data || []) as PromoCampaignRow[];
}

export async function getPromoCampaign(
  id: string
): Promise<PromoCampaignRow | null> {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase
    .from("promo_campaigns")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data as PromoCampaignRow) || null;
}

function buildRowPatch(input: PromoCampaignInput) {
  const discountType = input.discountType || "none";
  const eligiblePlan = input.eligiblePlan || "pro_monthly";
  const prices = deriveCampaignPriceLabels({
    eligiblePlan,
    discountType,
    discountValue: input.discountValue ?? null,
  });
  const productId =
    eligiblePlan === "pro_yearly"
      ? resolveDodoProductId("pro_yearly")
      : resolveDodoProductId("pro_monthly");

  return {
    name: input.name.trim(),
    headline: input.headline.trim(),
    subtitle: input.subtitle?.trim() || null,
    badge_text: input.badgeText?.trim() || null,
    description: input.description?.trim() || null,
    discount_type: discountType,
    discount_value:
      discountType === "none" ? null : Number(input.discountValue),
    discount_code:
      discountType === "none" ? null : (input.discountCode || "").trim() || null,
    eligible_plan: eligiblePlan,
    eligible_product_id: productId,
    display_original_price: prices.original,
    display_discounted_price: prices.discounted,
    cta_label: (input.ctaLabel || "Get Pro").trim(),
    cta_url: (input.ctaUrl || "/pricing").trim(),
    cta_deep_link: input.ctaDeepLink?.trim() || null,
    cta_new_tab: Boolean(input.ctaNewTab),
    placement: input.placement || "homepage_top",
    pages: input.pages?.length ? input.pages : ["/"],
    theme: input.theme || "forest_ivory",
    show_desktop: input.showDesktop !== false,
    show_mobile: input.showMobile !== false,
    dismissible: input.dismissible !== false,
    display_frequency: input.displayFrequency || "once_per_campaign",
    starts_at: input.startsAt || null,
    ends_at: input.endsAt || null,
    show_countdown: Boolean(input.showCountdown),
    auto_activate: input.autoActivate !== false,
    auto_expire: input.autoExpire !== false,
    show_purchase_social_proof: Boolean(input.showPurchaseSocialProof),
    purchase_metric_type:
      input.purchaseMetricType || "active_pro_subscribers",
    social_proof_label:
      input.socialProofLabel?.trim() ||
      "creators have upgraded to Fayframe Pro",
    updated_at: nowIso(),
  };
}

export async function createPromoCampaign(input: {
  data: PromoCampaignInput;
  adminUserId: string;
  adminEmail: string;
}) {
  const err = validatePromoInput(input.data);
  if (err) throw new Error(err);

  const supabase = createServiceSupabase();
  const patch = buildRowPatch(input.data);
  const { data, error } = await supabase
    .from("promo_campaigns")
    .insert({
      ...patch,
      status: "draft",
      created_by: input.adminUserId,
    })
    .select("*")
    .single();
  if (error) throw error;
  await writePromoAudit({
    campaignId: data.id,
    adminUserId: input.adminUserId,
    adminEmail: input.adminEmail,
    action: "create",
  });
  return data as PromoCampaignRow;
}

export async function updatePromoCampaign(input: {
  id: string;
  data: PromoCampaignInput;
  adminUserId: string;
  adminEmail: string;
}) {
  const err = validatePromoInput(input.data);
  if (err) throw new Error(err);
  const existing = await getPromoCampaign(input.id);
  if (!existing) throw new Error("Campaign not found");

  const supabase = createServiceSupabase();
  const patch = buildRowPatch(input.data);
  // Editing discount fields clears verification.
  const discountChanged =
    patch.discount_type !== existing.discount_type ||
    String(patch.discount_value) !== String(existing.discount_value) ||
    (patch.discount_code || "") !== (existing.discount_code || "") ||
    patch.eligible_plan !== existing.eligible_plan;

  const { data, error } = await supabase
    .from("promo_campaigns")
    .update({
      ...patch,
      ...(discountChanged
        ? {
            discount_verified: false,
            discount_verified_at: null,
          }
        : {}),
    })
    .eq("id", input.id)
    .select("*")
    .single();
  if (error) throw error;
  await writePromoAudit({
    campaignId: input.id,
    adminUserId: input.adminUserId,
    adminEmail: input.adminEmail,
    action: "update",
    detail: { discountChanged },
  });
  return data as PromoCampaignRow;
}

async function setStatus(input: {
  id: string;
  status: PromoCampaignStatus;
  adminUserId: string;
  adminEmail: string;
  action: string;
  extra?: Record<string, unknown>;
}) {
  const row = await getPromoCampaign(input.id);
  if (!row) throw new Error("Campaign not found");

  if (input.status === "active" || input.status === "scheduled") {
    const gate = canPublishCampaign(row);
    if (!gate.ok) throw new Error(gate.reason || "Cannot publish");

    if (input.status === "active") {
      const supabase = createServiceSupabase();
      const { data: others } = await supabase
        .from("promo_campaigns")
        .select("id, name")
        .eq("placement", row.placement)
        .eq("status", "active")
        .neq("id", row.id);
      if (others && others.length > 0) {
        throw new Error(
          `Placement "${row.placement}" already has active campaign: ${others[0].name}`
        );
      }
    }
  }

  const supabase = createServiceSupabase();
  const patch: Record<string, unknown> = {
    status: input.status,
    updated_at: nowIso(),
    ...(input.extra || {}),
  };
  if (input.status === "active" || input.status === "scheduled") {
    patch.published_at = row.published_at || nowIso();
  }
  if (input.status === "archived") {
    patch.archived_at = nowIso();
  } else if (
    input.status === "draft" ||
    input.status === "active" ||
    input.status === "scheduled" ||
    input.status === "paused"
  ) {
    patch.archived_at = null;
  }

  const { data, error } = await supabase
    .from("promo_campaigns")
    .update(patch)
    .eq("id", input.id)
    .select("*")
    .single();
  if (error) {
    if (error.message?.includes("promo_campaigns_one_active_placement")) {
      throw new Error("Another active campaign already occupies this placement");
    }
    throw error;
  }
  await writePromoAudit({
    campaignId: input.id,
    adminUserId: input.adminUserId,
    adminEmail: input.adminEmail,
    action: input.action,
    detail: { status: input.status },
  });
  return data as PromoCampaignRow;
}

export async function publishPromoCampaign(input: {
  id: string;
  adminUserId: string;
  adminEmail: string;
}) {
  const row = await getPromoCampaign(input.id);
  if (!row) throw new Error("Campaign not found");
  const starts = row.starts_at ? Date.parse(row.starts_at) : null;
  const status: PromoCampaignStatus =
    starts != null && starts > Date.now() ? "scheduled" : "active";
  return setStatus({ ...input, status, action: "publish" });
}

export async function pausePromoCampaign(input: {
  id: string;
  adminUserId: string;
  adminEmail: string;
}) {
  return setStatus({ ...input, status: "paused", action: "pause" });
}

export async function resumePromoCampaign(input: {
  id: string;
  adminUserId: string;
  adminEmail: string;
}) {
  const row = await getPromoCampaign(input.id);
  if (!row) throw new Error("Campaign not found");
  const starts = row.starts_at ? Date.parse(row.starts_at) : null;
  const status: PromoCampaignStatus =
    starts != null && starts > Date.now() ? "scheduled" : "active";
  return setStatus({ ...input, status, action: "resume" });
}

export async function archivePromoCampaign(input: {
  id: string;
  adminUserId: string;
  adminEmail: string;
}) {
  return setStatus({ ...input, status: "archived", action: "archive" });
}

export async function markDiscountVerified(input: {
  id: string;
  adminUserId: string;
  adminEmail: string;
  notes?: string;
}) {
  const row = await getPromoCampaign(input.id);
  if (!row) throw new Error("Campaign not found");
  const gate = evaluateDiscountGate({ ...row, discount_verified: true });
  if (gate.reason?.includes("sponsorship-only") || gate.reason?.includes("Sponsorship")) {
    throw new Error(gate.reason);
  }
  if (row.discount_type === "none") {
    throw new Error("No discount to verify");
  }
  const supabase = createServiceSupabase();
  const { data, error } = await supabase
    .from("promo_campaigns")
    .update({
      discount_verified: true,
      discount_verified_at: nowIso(),
      discount_verification_notes: input.notes?.trim() || null,
      updated_at: nowIso(),
    })
    .eq("id", input.id)
    .select("*")
    .single();
  if (error) throw error;
  await writePromoAudit({
    campaignId: input.id,
    adminUserId: input.adminUserId,
    adminEmail: input.adminEmail,
    action: "verify_discount",
  });
  return data as PromoCampaignRow;
}

export async function duplicatePromoCampaign(input: {
  id: string;
  adminUserId: string;
  adminEmail: string;
}) {
  const row = await getPromoCampaign(input.id);
  if (!row) throw new Error("Campaign not found");
  const supabase = createServiceSupabase();
  const { id: _id, created_at: _c, updated_at: _u, published_at: _p, archived_at: _a, ...rest } = row;
  const { data, error } = await supabase
    .from("promo_campaigns")
    .insert({
      ...rest,
      name: `${row.name} (copy)`.slice(0, 80),
      status: "draft",
      discount_verified: false,
      discount_verified_at: null,
      created_by: input.adminUserId,
      created_at: nowIso(),
      updated_at: nowIso(),
      published_at: null,
      archived_at: null,
    })
    .select("*")
    .single();
  if (error) throw error;
  await writePromoAudit({
    campaignId: data.id,
    adminUserId: input.adminUserId,
    adminEmail: input.adminEmail,
    action: "duplicate",
    detail: { from: input.id },
  });
  return data as PromoCampaignRow;
}

export async function deletePromoCampaign(input: {
  id: string;
  adminUserId: string;
  adminEmail: string;
}) {
  const supabase = createServiceSupabase();
  const { error } = await supabase
    .from("promo_campaigns")
    .delete()
    .eq("id", input.id);
  if (error) throw error;
  await writePromoAudit({
    campaignId: input.id,
    adminUserId: input.adminUserId,
    adminEmail: input.adminEmail,
    action: "delete",
  });
}

export async function expireDueCampaigns() {
  const supabase = createServiceSupabase();
  const { data } = await supabase
    .from("promo_campaigns")
    .select("*")
    .in("status", ["active", "scheduled"]);
  const rows = (data || []) as PromoCampaignRow[];
  for (const row of rows) {
    if (resolveEffectiveStatus(row) === "expired") {
      await supabase
        .from("promo_campaigns")
        .update({ status: "expired", updated_at: nowIso() })
        .eq("id", row.id)
        .in("status", ["active", "scheduled"]);
    } else if (
      row.status === "scheduled" &&
      resolveEffectiveStatus(row) === "active"
    ) {
      await supabase
        .from("promo_campaigns")
        .update({ status: "active", updated_at: nowIso() })
        .eq("id", row.id)
        .eq("status", "scheduled");
    }
  }
}

export async function getPublicActiveCampaign(input: {
  path: string;
}): Promise<PromoCampaignPublic | null> {
  await expireDueCampaigns();
  const supabase = createServiceSupabase();
  const { data, error } = await supabase.rpc("promo_campaigns_public_active", {
    p_path: input.path || "/",
    p_placement: null,
  });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as PromoCampaignRow | undefined;
  if (!row) return null;
  if (!isCampaignEligibleNow(row)) return null;

  const gate = evaluateDiscountGate(row);
  let socialProofCount: number | null = null;
  let socialProofLabel = row.social_proof_label;
  if (row.show_purchase_social_proof) {
    const proof = await resolvePurchaseSocialProof({
      metricType: row.purchase_metric_type,
      campaignStartsAt: row.starts_at,
      campaignEndsAt: row.ends_at,
    });
    if (proof) {
      socialProofCount = proof.count;
      socialProofLabel = proof.labelSuffix;
    }
  }

  return {
    id: row.id,
    headline: row.headline,
    subtitle: row.subtitle,
    badgeText: row.badge_text,
    discountType: row.discount_type,
    discountValue: row.discount_value,
    discountCode: gate.redeemable ? row.discount_code : null,
    eligiblePlan: row.eligible_plan,
    displayOriginalPrice: row.display_original_price,
    displayDiscountedPrice: gate.redeemable
      ? row.display_discounted_price
      : null,
    ctaLabel: row.cta_label,
    ctaUrl: row.cta_url,
    ctaDeepLink: row.cta_deep_link,
    ctaNewTab: row.cta_new_tab,
    theme: row.theme,
    showDesktop: row.show_desktop,
    showMobile: row.show_mobile,
    dismissible: row.dismissible,
    displayFrequency: row.display_frequency,
    endsAt: row.show_countdown ? row.ends_at : null,
    showCountdown: Boolean(row.show_countdown && row.ends_at),
    showPurchaseSocialProof: Boolean(
      row.show_purchase_social_proof && socialProofCount != null
    ),
    socialProofLabel,
    socialProofCount,
    discountRedeemable: gate.redeemable,
  };
}

export async function recordPromoEvent(input: {
  campaignId: string;
  eventType: "impression" | "cta_click" | "dismiss" | "checkout_start" | "conversion";
  visitorHash?: string | null;
  userId?: string | null;
  path?: string | null;
  meta?: Record<string, unknown>;
}) {
  const supabase = createServiceSupabase();
  // Soft dedupe impressions: same visitor within 30 minutes
  if (input.eventType === "impression" && input.visitorHash) {
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data: existing } = await supabase
      .from("promo_campaign_events")
      .select("id")
      .eq("campaign_id", input.campaignId)
      .eq("event_type", "impression")
      .eq("visitor_hash", input.visitorHash)
      .gte("created_at", since)
      .limit(1);
    if (existing && existing.length) return { deduped: true };
  }

  const { error } = await supabase.from("promo_campaign_events").insert({
    campaign_id: input.campaignId,
    event_type: input.eventType,
    visitor_hash: input.visitorHash || null,
    user_id: input.userId || null,
    path: input.path || null,
    meta: input.meta || {},
  });
  if (error) throw error;
  return { deduped: false };
}

export async function getCampaignAnalytics(campaignId: string) {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase
    .from("promo_campaign_events")
    .select("event_type")
    .eq("campaign_id", campaignId);
  if (error) throw error;
  const tallies = {
    impression: 0,
    cta_click: 0,
    dismiss: 0,
    checkout_start: 0,
    conversion: 0,
  };
  for (const row of data || []) {
    const t = row.event_type as keyof typeof tallies;
    if (t in tallies) tallies[t] += 1;
  }
  const conversionRate =
    tallies.cta_click > 0
      ? Number(((tallies.conversion / tallies.cta_click) * 100).toFixed(2))
      : 0;
  return { ...tallies, conversionRate };
}
