import { NextResponse } from "next/server";
import { requireSponsorAdmin } from "@/lib/admin/require-admin";
import {
  archivePromoCampaign,
  createPromoCampaign,
  deletePromoCampaign,
  duplicatePromoCampaign,
  getCampaignAnalytics,
  getPromoCampaign,
  listPromoCampaignsAdmin,
  markDiscountVerified,
  pausePromoCampaign,
  publishPromoCampaign,
  resumePromoCampaign,
  summarizePromoStatuses,
  updatePromoCampaign,
} from "@/lib/promo-campaigns/service";
import { evaluateDiscountGate } from "@/lib/promo-campaigns/discount-gate";
import type { PromoCampaignInput } from "@/lib/promo-campaigns/types";

export const dynamic = "force-dynamic";

function parseInput(body: Record<string, unknown>): PromoCampaignInput {
  return {
    name: String(body.name || ""),
    headline: String(body.headline || ""),
    subtitle: body.subtitle != null ? String(body.subtitle) : undefined,
    badgeText: body.badgeText != null ? String(body.badgeText) : undefined,
    description: body.description != null ? String(body.description) : undefined,
    discountType: (body.discountType as PromoCampaignInput["discountType"]) || "none",
    discountValue:
      body.discountValue === "" || body.discountValue == null
        ? null
        : Number(body.discountValue),
    discountCode: body.discountCode != null ? String(body.discountCode) : null,
    eligiblePlan: (body.eligiblePlan as PromoCampaignInput["eligiblePlan"]) || "pro_monthly",
    ctaLabel: body.ctaLabel != null ? String(body.ctaLabel) : "Get Pro",
    ctaUrl: body.ctaUrl != null ? String(body.ctaUrl) : "/pricing",
    ctaDeepLink: body.ctaDeepLink != null ? String(body.ctaDeepLink) : null,
    ctaNewTab: Boolean(body.ctaNewTab),
    placement: (body.placement as PromoCampaignInput["placement"]) || "homepage_top",
    pages: Array.isArray(body.pages) ? body.pages.map(String) : ["/"],
    theme: (body.theme as PromoCampaignInput["theme"]) || "forest_ivory",
    showDesktop: body.showDesktop !== false,
    showMobile: body.showMobile !== false,
    dismissible: body.dismissible !== false,
    displayFrequency:
      (body.displayFrequency as PromoCampaignInput["displayFrequency"]) ||
      "once_per_campaign",
    startsAt: body.startsAt ? String(body.startsAt) : null,
    endsAt: body.endsAt ? String(body.endsAt) : null,
    showCountdown: Boolean(body.showCountdown),
    autoActivate: body.autoActivate !== false,
    autoExpire: body.autoExpire !== false,
    showPurchaseSocialProof: Boolean(body.showPurchaseSocialProof),
    purchaseMetricType:
      (body.purchaseMetricType as PromoCampaignInput["purchaseMetricType"]) ||
      "active_pro_subscribers",
    socialProofLabel:
      body.socialProofLabel != null
        ? String(body.socialProofLabel)
        : undefined,
  };
}

export async function GET() {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  try {
    const campaigns = await listPromoCampaignsAdmin();
    return NextResponse.json({
      campaigns,
      counts: summarizePromoStatuses(campaigns),
      gates: {
        DODO_LIVE_CHECKOUT_ENABLED: process.env.DODO_LIVE_CHECKOUT_ENABLED === "true",
        DODO_PAYMENTS_ENVIRONMENT: process.env.DODO_PAYMENTS_ENVIRONMENT || "test_mode",
      },
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed to load" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const action = String(body.action || "");
    const id = body.id ? String(body.id) : "";
    const ctx = {
      adminUserId: admin.id,
      adminEmail: admin.email || "",
    };

    switch (action) {
      case "create": {
        const row = await createPromoCampaign({ data: parseInput(body), ...ctx });
        return NextResponse.json({ campaign: row });
      }
      case "update": {
        const row = await updatePromoCampaign({
          id,
          data: parseInput(body),
          ...ctx,
        });
        return NextResponse.json({ campaign: row });
      }
      case "publish": {
        const row = await publishPromoCampaign({ id, ...ctx });
        return NextResponse.json({ campaign: row });
      }
      case "pause": {
        const row = await pausePromoCampaign({ id, ...ctx });
        return NextResponse.json({ campaign: row });
      }
      case "resume": {
        const row = await resumePromoCampaign({ id, ...ctx });
        return NextResponse.json({ campaign: row });
      }
      case "archive": {
        const row = await archivePromoCampaign({ id, ...ctx });
        return NextResponse.json({ campaign: row });
      }
      case "duplicate": {
        const row = await duplicatePromoCampaign({ id, ...ctx });
        return NextResponse.json({ campaign: row });
      }
      case "delete": {
        await deletePromoCampaign({ id, ...ctx });
        return NextResponse.json({ ok: true });
      }
      case "verify_discount": {
        const row = await markDiscountVerified({
          id,
          notes: body.notes ? String(body.notes) : undefined,
          ...ctx,
        });
        return NextResponse.json({ campaign: row });
      }
      case "get": {
        const row = await getPromoCampaign(id);
        if (!row) {
          return NextResponse.json({ error: "Not found" }, { status: 404 });
        }
        const analytics = await getCampaignAnalytics(id);
        return NextResponse.json({
          campaign: row,
          discountGate: evaluateDiscountGate(row),
          analytics,
        });
      }
      case "analytics": {
        const analytics = await getCampaignAnalytics(id);
        return NextResponse.json({ analytics });
      }
      default:
        return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Request failed" },
      { status: 400 }
    );
  }
}
