import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { resolveBillingReturnUrl } from "@/lib/app-base-url";
import { getDodoClient } from "@/lib/billing/dodo";
import {
  isLiveCheckoutEnabled,
  isPlanKey,
  resolveDodoProductId,
  type PlanKey,
} from "@/lib/billing/plans";
import { rateLimit } from "@/lib/billing/rate-limit";
import { evaluateDiscountGate } from "@/lib/promo-campaigns/discount-gate";
import {
  getPromoCampaign,
  isCampaignEligibleNow,
  recordPromoEvent,
} from "@/lib/promo-campaigns/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!isPlanKey(body?.planKey)) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }
    const planKey = body.planKey;

    const envMode = process.env.DODO_PAYMENTS_ENVIRONMENT || "test_mode";
    if (envMode === "live_mode" && !isLiveCheckoutEnabled()) {
        return NextResponse.json(
          {
            error:
              "Pro checkout is temporarily unavailable while billing setup is being finalized.",
          },
          { status: 403 }
        );
    }

    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required" },
        { status: 401 }
      );
    }

    const limited = rateLimit({
      key: `checkout:${session.user.id}`,
      limit: 8,
      windowMs: 60_000,
    });
    if (!limited.ok) {
      return NextResponse.json(
        { error: "Too many checkout attempts. Try again shortly." },
        { status: 429 }
      );
    }

    const productId = resolveDodoProductId(planKey);
    if (!productId) {
      return NextResponse.json(
        {
          error:
            "Pro checkout is temporarily unavailable. Please try again later.",
        },
        { status: 500 }
      );
    }

    // Never accept browser-supplied product IDs or prices.
    if (body?.product_id || body?.price || body?.amount) {
      return NextResponse.json(
        { error: "Client-supplied product pricing is not allowed" },
        { status: 400 }
      );
    }

    const returnUrl = resolveBillingReturnUrl("/studio?billing=success");

    const email = session.user.email;
    if (!email) {
      return NextResponse.json(
        { error: "Authenticated user is missing an email address" },
        { status: 400 }
      );
    }

    // Optional campaign attribution — never trusts client discount codes.
    let campaignId: string | null = null;
    let discountCodes: string[] | undefined;
    const requestedCampaignId =
      typeof body?.campaignId === "string" ? body.campaignId.trim() : "";
    if (requestedCampaignId) {
      const campaign = await getPromoCampaign(requestedCampaignId);
      if (!campaign || !isCampaignEligibleNow(campaign)) {
        return NextResponse.json(
          { error: "This promotional campaign is no longer available." },
          { status: 400 }
        );
      }
      const planOk =
        campaign.eligible_plan === "pro_both" ||
        campaign.eligible_plan === (planKey as PlanKey);
      if (!planOk) {
        return NextResponse.json(
          { error: "Campaign does not apply to this plan." },
          { status: 400 }
        );
      }
      const gate = evaluateDiscountGate(campaign);
      if (campaign.discount_type !== "none") {
        if (!gate.redeemable || !campaign.discount_code) {
          return NextResponse.json(
            {
              error:
                "Campaign discount is not verified for Pro and cannot be applied.",
            },
            { status: 400 }
          );
        }
        discountCodes = [campaign.discount_code];
      }
      campaignId = campaign.id;
      await recordPromoEvent({
        campaignId,
        eventType: "checkout_start",
        userId: session.user.id,
        path: "/api/billing/checkout",
      });
    }

    const client = getDodoClient();
    const checkout = await client.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: {
        email,
        name:
          session.user.user_metadata?.full_name || email || "Fayframe user",
      },
      return_url: returnUrl,
      ...(discountCodes
        ? {
            discount_codes: discountCodes,
            feature_flags: { allow_discount_code: false },
          }
        : {}),
      metadata: {
        supabase_user_id: session.user.id,
        plan_key: planKey,
        ...(campaignId ? { promo_campaign_id: campaignId } : {}),
      },
    });

    return NextResponse.json({
      checkout_url: checkout.checkout_url,
      session_id: checkout.session_id,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Checkout failed",
      },
      { status: 500 }
    );
  }
}
