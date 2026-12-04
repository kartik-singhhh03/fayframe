import { createServiceSupabase } from "@/lib/billing/entitlements";
import { expireUnpaidApprovals } from "@/lib/sponsors/service";

export type HousekeepingSummary = {
  ok: boolean;
  skipped?: string;
  holdsReleased: number;
  unpaidApprovalsExpired: number;
  expiredApplications: number;
  slotsReleased: number;
  presenceDeleted: number;
  tempLogosCleared: number;
  error?: string;
};

const TEMP_LOGO_STATUSES = [
  "cancelled",
  "expired",
  "rejected",
  "rejected_refunded",
  "approved_payment_expired",
  "slot_conflict_refund",
] as const;

/**
 * Daily housekeeping only.
 * Ten-minute holds, public visibility, and Pro entitlements do NOT depend on this.
 * Dodo webhooks remain billing source of truth — this never refunds/cancels subscriptions.
 */
export async function runHousekeeping(): Promise<HousekeepingSummary> {
  const db = createServiceSupabase();
  const empty: HousekeepingSummary = {
    ok: true,
    holdsReleased: 0,
    unpaidApprovalsExpired: 0,
    expiredApplications: 0,
    slotsReleased: 0,
    presenceDeleted: 0,
    tempLogosCleared: 0,
  };

  // Notify advertisers whose 48h payment window just expired (DB-time)
  const unpaidApprovalsExpired = await expireUnpaidApprovals({ notify: true });

  const { data, error } = await db.rpc("sponsor_run_housekeeping");
  if (error) {
    // Fallback if migration not applied yet — best-effort durable cleanup
    console.warn("sponsor_run_housekeeping", error.message);
    return {
      ...(await runHousekeepingFallback(db, empty)),
      unpaidApprovalsExpired,
    };
  }

  const row = (data || {}) as Record<string, unknown>;
  if (row.skipped === "lock_held") {
    return { ...empty, skipped: "lock_held", unpaidApprovalsExpired };
  }

  const summary: HousekeepingSummary = {
    ok: row.ok !== false,
    holdsReleased: Number(row.holdsReleased || 0),
    unpaidApprovalsExpired: Number(
      row.unpaidApprovalsExpired ?? unpaidApprovalsExpired
    ),
    expiredApplications: Number(row.expiredApplications || 0),
    slotsReleased: Number(row.slotsReleased || 0),
    presenceDeleted: Number(row.presenceDeleted || 0),
    tempLogosCleared: 0,
  };

  summary.tempLogosCleared = await clearEligibleTempLogos(db);
  return summary;
}

async function runHousekeepingFallback(
  db: ReturnType<typeof createServiceSupabase>,
  base: HousekeepingSummary
): Promise<HousekeepingSummary> {
  const now = new Date().toISOString();

  const { data: released } = await db.rpc("sponsor_release_expired_holds");
  const holdsReleased = Number(released || 0);
  const unpaidApprovalsExpired = await expireUnpaidApprovals({ notify: true });

  const { data: expired } = await db
    .from("sponsor_applications")
    .update({ application_status: "expired", updated_at: now })
    .in("application_status", ["active", "cancel_at_period_end", "paused"])
    .lt("campaign_end", now)
    .select("id, slot_id");

  const slotIds = Array.from(
    new Set(
      (expired || [])
        .map((row) => row.slot_id)
        .filter((id): id is string => Boolean(id))
    )
  );

  let slotsReleased = 0;
  for (const slotId of slotIds) {
    const appId = (expired || []).find((r) => r.slot_id === slotId)?.id;
    let q = db
      .from("sponsor_slots")
      .update({
        status: "available",
        current_application_id: null,
        held_until: null,
        updated_at: now,
      })
      .eq("id", slotId);
    if (appId) q = q.eq("current_application_id", appId);
    const { error } = await q;
    if (!error) slotsReleased += 1;
  }

  const cutoff = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count: presenceDeleted } = await db
    .from("presence_sessions")
    .delete({ count: "exact" })
    .lt("last_seen", cutoff);

  const tempLogosCleared = await clearEligibleTempLogos(db);

  return {
    ...base,
    holdsReleased,
    unpaidApprovalsExpired,
    expiredApplications: expired?.length ?? 0,
    slotsReleased,
    presenceDeleted: presenceDeleted ?? 0,
    tempLogosCleared,
  };
}

/** Remove private logo objects for terminal apps older than 7 days. Never touches payments. */
async function clearEligibleTempLogos(
  db: ReturnType<typeof createServiceSupabase>
): Promise<number> {
  const bucket =
    process.env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private";
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: rows } = await db
    .from("sponsor_applications")
    .select("id, logo_private_path")
    .in("application_status", [...TEMP_LOGO_STATUSES])
    .lt("updated_at", cutoff)
    .not("logo_private_path", "is", null)
    .limit(50);

  if (!rows?.length) return 0;

  let cleared = 0;
  for (const row of rows) {
    const path = row.logo_private_path as string;
    if (!path) continue;
    const { error } = await db.storage.from(bucket).remove([path]);
    if (error) continue;
    await db
      .from("sponsor_applications")
      .update({
        logo_private_path: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id)
      .eq("logo_private_path", path);
    cleared += 1;
  }
  return cleared;
}
