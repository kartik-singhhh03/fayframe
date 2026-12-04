import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { requireSponsorAdmin } from "@/lib/admin/require-admin";
import {
  createHousePromotion,
  deleteHousePromotion,
  getHousePromotion,
  isHouseEligibleNow,
  listHousePromotionsAdmin,
  reorderHousePromotions,
  summarizeHouseStatuses,
  updateHousePromotion,
} from "@/lib/house-promotions/service";
import type { HousePromotionStatus } from "@/lib/house-promotions/types";
import {
  validateHouseAlt,
  validateHouseBrandName,
  validateHouseDescription,
  validateHouseNotes,
  validateHouseSchedule,
  validateHouseSlot,
  validateHouseStatus,
  validateHouseTagline,
  validateHouseUrl,
} from "@/lib/house-promotions/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function revalidateHousePublicSurfaces() {
  revalidatePath("/");
  revalidatePath("/api/sponsors/slots");
}

export async function GET() {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const promotions = await listHousePromotionsAdmin();
    return NextResponse.json({
      promotions,
      counts: summarizeHouseStatuses(promotions),
      sourceLabel: "HOUSE PROMOTION — NO BILLING",
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load" },
      { status: 500 }
    );
  }
}

type ActionBody = {
  action?: string;
  id?: string;
  orderedIds?: string[];
  brandName?: string;
  tagline?: string;
  destinationUrl?: string;
  logoPath?: string;
  logoPublicUrl?: string;
  logoAlt?: string;
  description?: string;
  status?: string;
  preferredSlotNumber?: number | null;
  sortOrder?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  internalNotes?: string;
};

export async function POST(req: NextRequest) {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: ActionBody;
  try {
    body = (await req.json()) as ActionBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const action = body.action || "create";
  const adminCtx = { id: admin.id, email: admin.email };

  try {
    if (action === "list") {
      const promotions = await listHousePromotionsAdmin();
      return NextResponse.json({
        promotions,
        counts: summarizeHouseStatuses(promotions),
      });
    }

    if (action === "reorder") {
      if (!Array.isArray(body.orderedIds) || body.orderedIds.length === 0) {
        return NextResponse.json({ error: "orderedIds required" }, { status: 400 });
      }
      await reorderHousePromotions(body.orderedIds.map(String), adminCtx);
      revalidateHousePublicSurfaces();
      return NextResponse.json({ ok: true });
    }

    if (action === "delete") {
      if (!body.id) {
        return NextResponse.json({ error: "id required" }, { status: 400 });
      }
      await deleteHousePromotion(body.id, adminCtx);
      revalidateHousePublicSurfaces();
      return NextResponse.json({ ok: true });
    }

    if (action === "get") {
      if (!body.id) {
        return NextResponse.json({ error: "id required" }, { status: 400 });
      }
      const row = await getHousePromotion(body.id);
      if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
      return NextResponse.json({ promotion: row });
    }

    if (
      action === "create" ||
      action === "update" ||
      action === "activate" ||
      action === "pause" ||
      action === "resume" ||
      action === "schedule" ||
      action === "archive" ||
      action === "restore"
    ) {
      const statusOverride: Partial<Record<string, HousePromotionStatus>> = {
        activate: "active",
        pause: "paused",
        resume: "active",
        schedule: "scheduled",
        archive: "archived",
        restore: "draft",
      };

      if (action !== "create" && !body.id) {
        return NextResponse.json({ error: "id required" }, { status: 400 });
      }

      if (action === "create") {
        const brandErr = validateHouseBrandName(body.brandName || "");
        const tagErr = validateHouseTagline(body.tagline || "");
        const urlErr = validateHouseUrl(body.destinationUrl || "");
        const descErr = validateHouseDescription(body.description);
        const notesErr = validateHouseNotes(body.internalNotes);
        const altErr = validateHouseAlt(body.logoAlt);
        const schedErr = validateHouseSchedule(body.startsAt, body.endsAt);
        const slot = validateHouseSlot(body.preferredSlotNumber);
        if (brandErr || tagErr || urlErr || descErr || notesErr || altErr || schedErr) {
          return NextResponse.json(
            {
              error:
                brandErr ||
                tagErr ||
                urlErr ||
                descErr ||
                notesErr ||
                altErr ||
                schedErr,
            },
            { status: 400 }
          );
        }
        if (typeof slot === "string") {
          return NextResponse.json({ error: slot }, { status: 400 });
        }
        if (!body.logoPath || !body.logoPublicUrl) {
          return NextResponse.json({ error: "Logo is required" }, { status: 400 });
        }
        const status =
          body.status && validateHouseStatus(body.status) ? body.status : "draft";
        const row = await createHousePromotion(
          {
            brand_name: body.brandName!.trim(),
            tagline: body.tagline!.trim(),
            destination_url: body.destinationUrl!.trim(),
            logo_path: body.logoPath,
            logo_public_url: body.logoPublicUrl,
            logo_alt: body.logoAlt?.trim() || null,
            description: body.description?.trim() || null,
            status,
            preferred_slot_number: slot,
            sort_order: Number.isFinite(body.sortOrder) ? Number(body.sortOrder) : 100,
            starts_at: body.startsAt || null,
            ends_at: body.endsAt || null,
            internal_notes: body.internalNotes?.trim() || null,
          },
          adminCtx
        );
        revalidateHousePublicSurfaces();
        return NextResponse.json({
          promotion: row,
          sourceLabel: "HOUSE PROMOTION — NO BILLING",
          message: "House promotion created",
        });
      }

      const existing = await getHousePromotion(body.id!);
      if (!existing) {
        return NextResponse.json({ error: "Not found" }, { status: 404 });
      }

      const patch: Record<string, unknown> = {};
      if (statusOverride[action]) {
        patch.status = statusOverride[action];
      }

      if (action === "activate" || action === "resume") {
        if (!existing.logo_public_url) {
          return NextResponse.json(
            {
              error:
                "Cannot activate without a public logo URL. Upload a logo first.",
            },
            { status: 400 }
          );
        }
        const schedErr = validateHouseSchedule(
          existing.starts_at,
          existing.ends_at
        );
        if (schedErr) {
          return NextResponse.json({ error: schedErr }, { status: 400 });
        }
      }

      if (action === "update") {
        if (body.brandName != null) {
          const e = validateHouseBrandName(body.brandName);
          if (e) return NextResponse.json({ error: e }, { status: 400 });
          patch.brand_name = body.brandName.trim();
        }
        if (body.tagline != null) {
          const e = validateHouseTagline(body.tagline);
          if (e) return NextResponse.json({ error: e }, { status: 400 });
          patch.tagline = body.tagline.trim();
        }
        if (body.destinationUrl != null) {
          const e = validateHouseUrl(body.destinationUrl);
          if (e) return NextResponse.json({ error: e }, { status: 400 });
          patch.destination_url = body.destinationUrl.trim();
        }
        if (body.logoPath) patch.logo_path = body.logoPath;
        if (body.logoPublicUrl) patch.logo_public_url = body.logoPublicUrl;
        if (body.logoAlt !== undefined) {
          const e = validateHouseAlt(body.logoAlt);
          if (e) return NextResponse.json({ error: e }, { status: 400 });
          patch.logo_alt = body.logoAlt?.trim() || null;
        }
        if (body.description !== undefined) {
          const e = validateHouseDescription(body.description);
          if (e) return NextResponse.json({ error: e }, { status: 400 });
          patch.description = body.description?.trim() || null;
        }
        if (body.internalNotes !== undefined) {
          const e = validateHouseNotes(body.internalNotes);
          if (e) return NextResponse.json({ error: e }, { status: 400 });
          patch.internal_notes = body.internalNotes?.trim() || null;
        }
        if (body.status && validateHouseStatus(body.status)) {
          patch.status = body.status;
        }
        if (body.preferredSlotNumber !== undefined) {
          const slot = validateHouseSlot(body.preferredSlotNumber);
          if (typeof slot === "string") {
            return NextResponse.json({ error: slot }, { status: 400 });
          }
          patch.preferred_slot_number = slot;
        }
        if (body.sortOrder != null && Number.isFinite(body.sortOrder)) {
          patch.sort_order = Number(body.sortOrder);
        }
        if (body.startsAt !== undefined || body.endsAt !== undefined) {
          const starts = body.startsAt !== undefined ? body.startsAt : existing.starts_at;
          const ends = body.endsAt !== undefined ? body.endsAt : existing.ends_at;
          const e = validateHouseSchedule(starts, ends);
          if (e) return NextResponse.json({ error: e }, { status: 400 });
          if (body.startsAt !== undefined) patch.starts_at = body.startsAt || null;
          if (body.endsAt !== undefined) patch.ends_at = body.endsAt || null;
        }
      }

      const row = await updateHousePromotion(body.id!, patch as never, adminCtx);
      revalidateHousePublicSurfaces();

      const actionMessages: Record<string, string> = {
        activate: "House promotion activated — public sponsor grid refreshed",
        pause: "House promotion paused — removed from public grid",
        resume: "House promotion resumed — public sponsor grid refreshed",
        archive: "House promotion archived — removed from public grid",
        restore: "House promotion restored to draft",
        schedule: "House promotion scheduled",
        update: "House promotion updated",
      };
      const eligibleNow = isHouseEligibleNow(row);
      const alreadyActive =
        action === "activate" && existing.status === "active";
      return NextResponse.json({
        promotion: row,
        sourceLabel: "HOUSE PROMOTION — NO BILLING",
        message: alreadyActive
          ? "Already active — public sponsor grid refreshed"
          : actionMessages[action] || "House promotion updated",
        publicEligibleNow: eligibleNow,
        preferredSlotNumber: row.preferred_slot_number,
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Request failed" },
      { status: 500 }
    );
  }
}
