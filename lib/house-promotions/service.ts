import { createServiceSupabase } from "@/lib/billing/entitlements";
import type {
  ActivityDisplayMode,
  HousePromotionPublic,
  HousePromotionRow,
  HousePromotionStatus,
} from "@/lib/house-promotions/types";
import type { SponsorSlotPublic } from "@/lib/sponsors/types";

function db() {
  return createServiceSupabase();
}

export function isHouseEligibleNow(
  row: Pick<HousePromotionRow, "status" | "starts_at" | "ends_at" | "logo_public_url">,
  nowMs = Date.now()
): boolean {
  if (!row.logo_public_url) return false;
  if (row.status !== "active" && row.status !== "scheduled") return false;
  if (row.starts_at) {
    const t = Date.parse(row.starts_at);
    if (Number.isFinite(t) && t > nowMs) return false;
  }
  if (row.ends_at) {
    const t = Date.parse(row.ends_at);
    if (Number.isFinite(t) && t <= nowMs) return false;
  }
  return true;
}

function toPublic(row: HousePromotionRow): HousePromotionPublic {
  return {
    id: row.id,
    brandName: row.brand_name,
    tagline: row.tagline,
    destinationUrl: row.destination_url,
    logoUrl: row.logo_public_url,
    logoAlt: row.logo_alt,
    preferredSlotNumber: row.preferred_slot_number,
    sortOrder: row.sort_order,
    source: "house",
  };
}

export async function listHousePromotionsAdmin(): Promise<HousePromotionRow[]> {
  const { data, error } = await db()
    .from("house_promotions")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data || []) as HousePromotionRow[];
}

export async function getHousePromotion(id: string): Promise<HousePromotionRow | null> {
  const { data, error } = await db()
    .from("house_promotions")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as HousePromotionRow) || null;
}

function mapPublicRow(r: Record<string, unknown>): HousePromotionPublic {
  const preferredRaw = r.preferred_slot_number;
  const preferredNum =
    typeof preferredRaw === "number"
      ? preferredRaw
      : Number.isFinite(Number(preferredRaw))
        ? Number(preferredRaw)
        : null;
  return {
    id: String(r.id),
    brandName: String(r.brand_name),
    tagline: String(r.tagline),
    destinationUrl: String(r.destination_url),
    logoUrl: String(r.logo_public_url || ""),
    logoAlt: (r.logo_alt as string) || null,
    preferredSlotNumber:
      preferredNum != null && preferredNum >= 1 && preferredNum <= 12
        ? preferredNum
        : null,
    sortOrder: Number(r.sort_order) || 100,
    source: "house" as const,
  };
}

export async function listEligibleHousePromotionsPublic(): Promise<
  HousePromotionPublic[]
> {
  const supabase = db();
  // Prefer RPC (server clock); fall back to filtered select via service role.
  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "house_promotions_public_list"
  );
  if (rpcError) {
    console.error(
      "[house_promotions] public_list RPC failed:",
      rpcError.message,
      rpcError.code
    );
  } else if (Array.isArray(rpcData)) {
    // Trust RPC eligibility (status/window/logo). Map even when empty so callers
    // can distinguish "none eligible" from "load failed".
    return rpcData.map((r: Record<string, unknown>) => mapPublicRow(r));
  }

  const { data, error } = await supabase
    .from("house_promotions")
    .select("*")
    .in("status", ["active", "scheduled"])
    .order("sort_order", { ascending: true });
  if (error) throw new Error(error.message);
  const now = Date.now();
  return ((data || []) as HousePromotionRow[])
    .filter((r) => isHouseEligibleNow(r, now))
    .map(toPublic);
}

/**
 * Fill only unoccupied paid-sponsor cells. Never displaces an active paid creative.
 */
export function mergeHouseIntoSlots(
  slots: SponsorSlotPublic[],
  house: HousePromotionPublic[]
): Array<
  SponsorSlotPublic & {
    house?: HousePromotionPublic | null;
  }
> {
  const used = new Set<string>();
  const result = slots.map((slot) => ({ ...slot, house: null as HousePromotionPublic | null }));

  // Pass 1: preferred slot matches
  for (const promo of house) {
    if (promo.preferredSlotNumber == null) continue;
    const cell = result.find((s) => s.slotNumber === promo.preferredSlotNumber);
    if (!cell || cell.active || cell.house) continue;
    if (cell.status !== "available" && cell.status !== "held") continue;
    cell.house = promo;
    used.add(promo.id);
  }

  // Pass 2: fill remaining empty available/held cells by sort order
  const remaining = house.filter((h) => !used.has(h.id));
  let ri = 0;
  for (const cell of result) {
    if (cell.active || cell.house) continue;
    if (cell.status !== "available" && cell.status !== "held") continue;
    if (ri >= remaining.length) break;
    cell.house = remaining[ri++];
  }

  return result;
}

export async function writeHouseAudit(input: {
  promotionId: string | null;
  adminUserId: string | null;
  adminEmail: string | null;
  action: string;
  detail?: Record<string, unknown>;
}) {
  await db().from("house_promotion_audit_log").insert({
    promotion_id: input.promotionId,
    admin_user_id: input.adminUserId,
    admin_email: input.adminEmail,
    action: input.action,
    detail: input.detail || {},
  });
}

export async function createHousePromotion(
  payload: Partial<HousePromotionRow> & {
    brand_name: string;
    tagline: string;
    destination_url: string;
    logo_path: string;
    logo_public_url: string;
    status: HousePromotionStatus;
  },
  admin: { id: string; email?: string | null }
): Promise<HousePromotionRow> {
  const { data, error } = await db()
    .from("house_promotions")
    .insert({
      ...payload,
      created_by: admin.id,
      updated_at: new Date().toISOString(),
    })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await writeHouseAudit({
    promotionId: data.id,
    adminUserId: admin.id,
    adminEmail: admin.email || null,
    action: "create",
    detail: { status: data.status },
  });
  return data as HousePromotionRow;
}

export async function updateHousePromotion(
  id: string,
  patch: Partial<HousePromotionRow>,
  admin: { id: string; email?: string | null }
): Promise<HousePromotionRow> {
  const next = {
    ...patch,
    updated_at: new Date().toISOString(),
  };
  if (patch.status === "archived" && !patch.archived_at) {
    next.archived_at = new Date().toISOString();
  }
  if (patch.status && patch.status !== "archived") {
    next.archived_at = null;
  }
  const { data, error } = await db()
    .from("house_promotions")
    .update(next)
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  await writeHouseAudit({
    promotionId: id,
    adminUserId: admin.id,
    adminEmail: admin.email || null,
    action: "update",
    detail: patch as Record<string, unknown>,
  });
  return data as HousePromotionRow;
}

export async function deleteHousePromotion(
  id: string,
  admin: { id: string; email?: string | null }
) {
  const { error } = await db().from("house_promotions").delete().eq("id", id);
  if (error) throw new Error(error.message);
  await writeHouseAudit({
    promotionId: id,
    adminUserId: admin.id,
    adminEmail: admin.email || null,
    action: "delete_permanent",
  });
}

export async function reorderHousePromotions(
  orderedIds: string[],
  admin: { id: string; email?: string | null }
) {
  const supabase = db();
  for (let i = 0; i < orderedIds.length; i++) {
    const { error } = await supabase
      .from("house_promotions")
      .update({ sort_order: (i + 1) * 10, updated_at: new Date().toISOString() })
      .eq("id", orderedIds[i]);
    if (error) throw new Error(error.message);
  }
  await writeHouseAudit({
    promotionId: null,
    adminUserId: admin.id,
    adminEmail: admin.email || null,
    action: "reorder",
    detail: { orderedIds },
  });
}

export async function getActivityDisplayMode(): Promise<ActivityDisplayMode> {
  try {
    const { data, error } = await db()
      .from("app_settings")
      .select("value")
      .eq("key", "activity_display_mode")
      .maybeSingle();
    if (error || !data) return "demo_preview";
    return data.value === "live_count" ? "live_count" : "demo_preview";
  } catch {
    return "demo_preview";
  }
}

export async function setActivityDisplayMode(
  mode: ActivityDisplayMode,
  admin: { id: string; email?: string | null }
) {
  const { error } = await db().from("app_settings").upsert({
    key: "activity_display_mode",
    value: mode,
    updated_at: new Date().toISOString(),
    updated_by: admin.id,
  });
  if (error) throw new Error(error.message);
  await writeHouseAudit({
    promotionId: null,
    adminUserId: admin.id,
    adminEmail: admin.email || null,
    action: "activity_mode",
    detail: { mode },
  });
}

export function summarizeHouseStatuses(rows: HousePromotionRow[]) {
  const counts = {
    total: rows.length,
    draft: 0,
    scheduled: 0,
    active: 0,
    paused: 0,
    archived: 0,
  };
  for (const r of rows) {
    if (r.status in counts) {
      counts[r.status as keyof typeof counts]++;
    }
  }
  return counts;
}
