import { createServiceSupabase } from "@/lib/billing/entitlements";
import {
  SLOT_COUNT,
  SLOT_HOLD_MINUTES,
  resolveSponsorPricing,
} from "@/lib/sponsors/pricing";
import type { BillingCountry } from "@/lib/billing/plans";
import type {
  SponsorApplicationStatus,
  SponsorCreative,
  SponsorPlacement,
  SponsorSlotPublic,
  SponsorSlotStatus,
} from "@/lib/sponsors/types";
import { canTransitionSponsorStatus } from "@/lib/sponsors/types";

export function serviceDb() {
  return createServiceSupabase();
}

export async function releaseExpiredHolds() {
  const db = serviceDb();
  const { data, error } = await db.rpc("sponsor_release_expired_holds");
  if (error) {
    // Fallback without RPC (migration not applied yet)
    console.warn("sponsor_release_expired_holds", error.message);
    return 0;
  }
  return Number(data || 0);
}

/** Expire unpaid post-approval holds (DB-time). Safe to call often. */
export async function expireUnpaidApprovals(options?: {
  notify?: boolean;
}) {
  const db = serviceDb();
  let due: Array<{
    id: string;
    contact_email: string;
    brand_name: string;
    slot_number: number;
  }> = [];
  if (options?.notify) {
    const { data } = await db
      .from("sponsor_applications")
      .select("id,contact_email,brand_name,slot_number")
      .in("application_status", ["approved_awaiting_payment", "checkout_pending"])
      .not("payment_deadline", "is", null)
      .lte("payment_deadline", new Date().toISOString());
    due = data || [];
  }

  const { data, error } = await db.rpc("sponsor_expire_unpaid_approvals");
  if (error) {
    console.warn("sponsor_expire_unpaid_approvals", error.message);
    return 0;
  }

  if (options?.notify && due.length) {
    const { sendSponsorMail } = await import("@/lib/sponsors/mail");
    for (const app of due) {
      try {
        await sendSponsorMail({
          to: app.contact_email,
          subject: "Fayframe sponsorship — payment window expired",
          text: [
            `The 48-hour payment window for “${app.brand_name}” (slot ${String(app.slot_number).padStart(2, "0")}) has ended.`,
            "",
            "The slot hold was released and your payment link is no longer valid.",
            "You may submit a fresh request, or ask us to reapprove if the frame is still available.",
            "",
            "No payment was taken for this expired approval.",
          ].join("\n"),
        });
      } catch (e) {
        console.error("expire unpaid notify failed", e);
      }
    }
  }

  return Number(data || 0);
}

/** Effective public status — expired holds are available immediately (DB-time). */
export function effectiveSlotStatus(input: {
  status: string;
  heldUntil: string | null | undefined;
  nowMs?: number;
}): SponsorSlotStatus {
  const nowMs = input.nowMs ?? Date.now();
  if (input.status === "held") {
    if (!input.heldUntil) return "available";
    const until = Date.parse(input.heldUntil);
    if (!Number.isFinite(until) || until <= nowMs) return "available";
    return "held";
  }
  if (
    input.status === "available" ||
    input.status === "pending_review" ||
    input.status === "active" ||
    input.status === "paused" ||
    input.status === "unavailable"
  ) {
    return input.status;
  }
  return "unavailable";
}

function isPubliclyEligibleApp(row: {
  application_status?: string | null;
  logo_public_url?: string | null;
  campaign_start?: string | null;
  campaign_end?: string | null;
}, nowMs = Date.now()) {
  if (row.application_status !== "active") return false;
  if (!row.logo_public_url) return false;
  if (row.campaign_start) {
    const start = Date.parse(row.campaign_start);
    if (Number.isFinite(start) && start > nowMs) return false;
  }
  if (row.campaign_end) {
    const end = Date.parse(row.campaign_end);
    if (Number.isFinite(end) && end <= nowMs) return false;
  }
  return true;
}

export async function listSlotsPublic(
  country: BillingCountry
): Promise<SponsorSlotPublic[]> {
  // Best-effort durable release; picker also treats expired holds as available
  await releaseExpiredHolds();
  await expireUnpaidApprovals();
  const db = serviceDb();
  const pricing = resolveSponsorPricing(country);
  const priceLabel = `${pricing.introDisplay} first month`;
  const nowMs = Date.now();

  const { data: slots, error } = await db
    .from("sponsor_slots")
    .select("slot_number,status,held_until,current_application_id")
    .order("slot_number", { ascending: true });

  if (error || !slots?.length) {
    // Graceful empty inventory before migration
    return Array.from({ length: SLOT_COUNT }, (_, i) => ({
      slotNumber: i + 1,
      status: "unavailable" as const,
      heldUntil: null,
      priceLabel,
      active: null,
    }));
  }

  const activeIds = slots
    .filter((s) => s.status === "active" && s.current_application_id)
    .map((s) => s.current_application_id as string);

  let creatives: Record<string, SponsorCreative> = {};
  if (activeIds.length) {
    const { data: apps } = await db
      .from("sponsor_applications")
      .select(
        "id,slot_number,brand_name,tagline,logo_public_url,destination_url,application_status,campaign_start,campaign_end"
      )
      .in("id", activeIds)
      .eq("application_status", "active");
    for (const a of apps || []) {
      if (!isPubliclyEligibleApp(a, nowMs)) continue;
      creatives[a.id] = {
        id: a.id,
        slotNumber: a.slot_number,
        brandName: a.brand_name,
        tagline: a.tagline,
        logoUrl: a.logo_public_url as string,
        destinationUrl: a.destination_url,
      };
    }
  }

  return slots.map((s) => {
    const status = effectiveSlotStatus({
      status: s.status,
      heldUntil: s.held_until,
      nowMs,
    });
    const active =
      status === "active" && s.current_application_id
        ? creatives[s.current_application_id] || null
        : null;
    return {
      slotNumber: s.slot_number,
      status,
      heldUntil: status === "held" ? s.held_until : null,
      priceLabel,
      active,
    };
  });
}

export async function listActiveCreatives(): Promise<SponsorCreative[]> {
  const db = serviceDb();
  const nowMs = Date.now();
  const { data, error } = await db.from("sponsor_public_active").select("*");
  if (error || !data) {
    // Fallback: DB-time filters without depending on view/cron
    const nowIso = new Date(nowMs).toISOString();
    const { data: apps } = await db
      .from("sponsor_applications")
      .select(
        "id,slot_number,brand_name,tagline,logo_public_url,destination_url,application_status,campaign_start,campaign_end,slot_id"
      )
      .eq("application_status", "active")
      .not("logo_public_url", "is", null)
      .or(`campaign_end.is.null,campaign_end.gt.${nowIso}`);
    const eligible = (apps || []).filter((a) => isPubliclyEligibleApp(a, nowMs));
    if (!eligible.length) return [];

    const slotIds = eligible
      .map((a) => a.slot_id)
      .filter((id): id is string => Boolean(id));
    const { data: slots } = slotIds.length
      ? await db
          .from("sponsor_slots")
          .select("id,status,current_application_id")
          .in("id", slotIds)
          .eq("status", "active")
      : { data: [] as { id: string; status: string; current_application_id: string | null }[] };
    const owned = new Set(
      (slots || [])
        .filter((s) => s.current_application_id)
        .map((s) => `${s.id}:${s.current_application_id}`)
    );

    return eligible
      .filter((a) => a.slot_id && owned.has(`${a.slot_id}:${a.id}`))
      .map((a) => ({
        id: a.id,
        slotNumber: a.slot_number,
        brandName: a.brand_name,
        tagline: a.tagline,
        logoUrl: a.logo_public_url as string,
        destinationUrl: a.destination_url,
      }));
  }
  return data
    .filter((a) =>
      isPubliclyEligibleApp(
        {
          application_status: "active",
          logo_public_url: a.logo_public_url,
          campaign_start: a.campaign_start,
          campaign_end: a.campaign_end,
        },
        nowMs
      )
    )
    .map((a) => ({
      id: a.id,
      slotNumber: a.slot_number,
      brandName: a.brand_name,
      tagline: a.tagline,
      logoUrl: a.logo_public_url,
      destinationUrl: a.destination_url,
    }));
}

/** Fair rotate two creatives for tool pages. */
export function pickToolSponsors(
  all: SponsorCreative[],
  seed: number,
  count = 2
): SponsorCreative[] {
  if (all.length === 0) return [];
  const sorted = [...all].sort((a, b) => a.slotNumber - b.slotNumber);
  const start = Math.abs(seed) % sorted.length;
  const out: SponsorCreative[] = [];
  for (let i = 0; i < Math.min(count, sorted.length); i++) {
    out.push(sorted[(start + i) % sorted.length]);
  }
  return out;
}

export async function transitionApplication(
  applicationId: string,
  to: SponsorApplicationStatus,
  extra: Record<string, unknown> = {}
) {
  const db = serviceDb();
  const { data: app, error } = await db
    .from("sponsor_applications")
    .select("application_status")
    .eq("id", applicationId)
    .maybeSingle();
  if (error || !app) throw new Error("Application not found");
  const from = app.application_status as SponsorApplicationStatus;
  if (!canTransitionSponsorStatus(from, to)) {
    throw new Error(`Invalid status transition ${from} → ${to}`);
  }
  const { error: upErr } = await db
    .from("sponsor_applications")
    .update({ application_status: to, updated_at: new Date().toISOString(), ...extra })
    .eq("id", applicationId);
  if (upErr) throw upErr;
}

export async function reserveSlot(slotNumber: number, applicationId: string) {
  const db = serviceDb();
  const { data, error } = await db.rpc("sponsor_reserve_slot", {
    p_slot_number: slotNumber,
    p_application_id: applicationId,
    p_hold_minutes: SLOT_HOLD_MINUTES,
  });
  if (error) throw error;
  return data as { ok: boolean; error?: string; held_until?: string; slot_id?: string };
}

export async function recordImpression(
  applicationId: string,
  placement: SponsorPlacement
) {
  const db = serviceDb();
  const day = new Date().toISOString().slice(0, 10);
  const { data: existing } = await db
    .from("sponsor_daily_stats")
    .select("id,impressions")
    .eq("sponsor_application_id", applicationId)
    .eq("date", day)
    .eq("placement", placement)
    .maybeSingle();
  if (existing) {
    await db
      .from("sponsor_daily_stats")
      .update({ impressions: (existing.impressions || 0) + 1 })
      .eq("id", existing.id);
  } else {
    await db.from("sponsor_daily_stats").insert({
      sponsor_application_id: applicationId,
      date: day,
      placement,
      impressions: 1,
      clicks: 0,
    });
  }
}

export async function recordClick(applicationId: string, placement: SponsorPlacement) {
  const db = serviceDb();
  const day = new Date().toISOString().slice(0, 10);
  const { data: existing } = await db
    .from("sponsor_daily_stats")
    .select("id,clicks")
    .eq("sponsor_application_id", applicationId)
    .eq("date", day)
    .eq("placement", placement)
    .maybeSingle();
  if (existing) {
    await db
      .from("sponsor_daily_stats")
      .update({ clicks: (existing.clicks || 0) + 1 })
      .eq("id", existing.id);
  } else {
    await db.from("sponsor_daily_stats").insert({
      sponsor_application_id: applicationId,
      date: day,
      placement,
      impressions: 0,
      clicks: 1,
    });
  }
}

export async function auditAdmin(input: {
  adminUserId?: string | null;
  applicationId?: string | null;
  action: string;
  reason?: string;
  meta?: Record<string, unknown>;
}) {
  const db = serviceDb();
  await db.from("sponsor_admin_audit_log").insert({
    admin_user_id: input.adminUserId || null,
    application_id: input.applicationId || null,
    action: input.action,
    reason: input.reason || null,
    meta: input.meta || null,
  });
}

export async function hasSponsorWebhookEvent(eventId: string) {
  const db = serviceDb();
  const { data } = await db
    .from("sponsor_webhook_events")
    .select("id,processing_status")
    .eq("dodo_event_id", eventId)
    .maybeSingle();
  return Boolean(data);
}

/**
 * Claim an event for processing. Returns:
 * - "claimed" if this worker should process
 * - "duplicate" if already processed or another worker claimed it
 */
export async function beginSponsorWebhookEvent(input: {
  eventId: string;
  eventType: string;
  payload: unknown;
}): Promise<"claimed" | "duplicate"> {
  const db = serviceDb();
  const { data: existing } = await db
    .from("sponsor_webhook_events")
    .select("id,processing_status")
    .eq("dodo_event_id", input.eventId)
    .maybeSingle();

  if (existing) {
    if (existing.processing_status === "failed") {
      await db
        .from("sponsor_webhook_events")
        .update({
          processing_status: "processing",
          processed_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .eq("processing_status", "failed");
      return "claimed";
    }
    return "duplicate";
  }

  const { error } = await db.from("sponsor_webhook_events").insert({
    dodo_event_id: input.eventId,
    event_type: input.eventType,
    payload: input.payload as object,
    processing_status: "processing",
  });
  if (error) {
    if (error.message.toLowerCase().includes("duplicate")) return "duplicate";
    throw error;
  }
  return "claimed";
}

export async function completeSponsorWebhookEvent(eventId: string) {
  const db = serviceDb();
  await db
    .from("sponsor_webhook_events")
    .update({
      processing_status: "processed",
      processed_at: new Date().toISOString(),
    })
    .eq("dodo_event_id", eventId);
}

export async function failSponsorWebhookEvent(eventId: string, reason: string) {
  const db = serviceDb();
  await db
    .from("sponsor_webhook_events")
    .update({
      processing_status: "failed",
      payload_hash: reason.slice(0, 200),
      processed_at: new Date().toISOString(),
    })
    .eq("dodo_event_id", eventId);
}

export async function recordSponsorWebhookEvent(input: {
  eventId: string;
  eventType: string;
  payload: unknown;
}) {
  await beginSponsorWebhookEvent(input);
  await completeSponsorWebhookEvent(input.eventId);
}
