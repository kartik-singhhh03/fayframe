import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDodoClient } from "@/lib/billing/dodo";
import { resolveDodoProductId, type PlanKey } from "@/lib/billing/plans";

const ALLOWED_PLANS: PlanKey[] = [
  "starter_monthly",
  "pro_monthly",
  "pro_yearly",
];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const planKey = body?.planKey as PlanKey;

    if (!ALLOWED_PLANS.includes(planKey)) {
      return NextResponse.json({ error: "Invalid plan" }, { status: 400 });
    }

    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const productId = resolveDodoProductId(planKey);
    if (!productId) {
      return NextResponse.json(
        {
          error:
            "Dodo product ID is not configured for this plan. Set DODO_PRODUCT_ID_* env vars.",
        },
        { status: 500 }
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
          session.user.user_metadata?.full_name ||
          email ||
          "Fayframe user",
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
