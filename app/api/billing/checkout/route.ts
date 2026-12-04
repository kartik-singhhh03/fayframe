import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDodoClient } from "@/lib/billing/dodo";
import {
  isLiveCheckoutEnabled,
  isPlanKey,
  resolveDodoProductId,
} from "@/lib/billing/plans";
import { rateLimit } from "@/lib/billing/rate-limit";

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
            "Live Dodo checkout is gated (DODO_LIVE_CHECKOUT_ENABLED=false). Use test_mode until compliance clearance.",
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
            "Dodo product ID is not configured for this plan. Set DODO_PRODUCT_ID_PRO_MONTHLY / DODO_PRODUCT_ID_PRO_YEARLY.",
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

    const returnUrl =
      process.env.DODO_PAYMENTS_RETURN_URL ||
      `${process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"}/studio?billing=success`;

    const email = session.user.email;
    if (!email) {
      return NextResponse.json(
        { error: "Authenticated user is missing an email address" },
        { status: 400 }
      );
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
      metadata: {
        supabase_user_id: session.user.id,
        plan_key: planKey,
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
