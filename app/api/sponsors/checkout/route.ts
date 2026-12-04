import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDodoClient } from "@/lib/billing/dodo";
import { isLiveCheckoutEnabled } from "@/lib/billing/plans";
import { rateLimit } from "@/lib/billing/rate-limit";
import {
  isSponsorTokenExpired,
  readSponsorAccessCookie,
  setSponsorAccessCookie,
  sponsorAccessTokensEqual,
} from "@/lib/sponsors/access-token";
import {
  getSponsorLaunchDiscountCode,
  getSponsorProductId,
  isSponsorLiveEnabled,
} from "@/lib/sponsors/pricing";
import { reserveSlot, serviceDb, transitionApplication } from "@/lib/sponsors/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body?.product_id || body?.price || body?.amount || body?.discount) {
      return NextResponse.json(
        { error: "Client-supplied pricing is not allowed" },
        { status: 400 }
      );
    }

    const envMode = process.env.DODO_PAYMENTS_ENVIRONMENT || "test_mode";
    if (envMode === "live_mode") {
      if (!isLiveCheckoutEnabled() || !isSponsorLiveEnabled()) {
        return NextResponse.json(
          {
            error:
              "Live sponsor checkout is gated (DODO_SPONSOR_LIVE_ENABLED / DODO_LIVE_CHECKOUT_ENABLED). Use test_mode until clearance.",
          },
          { status: 403 }
        );
      }
    }

    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const applicationId = String(body.applicationId || "");
    const bodyToken = String(body.accessToken || "");
    const cookieCreds = readSponsorAccessCookie();
    const cookieToken =
      cookieCreds?.applicationId === applicationId ? cookieCreds.token : "";
    const accessToken = bodyToken || cookieToken;
    const slotNumber = Number(body.slotNumber);
    if (!applicationId || !Number.isInteger(slotNumber)) {
      return NextResponse.json({ error: "Invalid application" }, { status: 400 });
    }
    if (!session?.user && !accessToken) {
      return NextResponse.json(
        { error: "Missing application access token" },
        { status: 400 }
      );
    }

    const rateKey = session?.user?.id || applicationId;
    const limited = rateLimit({
      key: `sponsor-checkout:${rateKey}`,
      limit: 6,
      windowMs: 60_000,
    });
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many checkout attempts" }, { status: 429 });
    }

    const productId = getSponsorProductId();
    if (!productId) {
      return NextResponse.json(
        {
          error:
            "DODO_SPONSOR_PRODUCT_ID is not configured. Create the sponsorship product in Dodo and set the env var.",
        },
        { status: 500 }
      );
    }

    const db = serviceDb();
    const { data: candidates } = await db
      .from("sponsor_applications")
      .select("*")
      .eq("id", applicationId)
      .limit(1);

    const row = candidates?.[0];
    if (!row) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }

    const ownsByUser = Boolean(
      session?.user?.id && row.user_id === session.user.id
    );
    const ownsByToken =
      Boolean(accessToken) &&
      !isSponsorTokenExpired(row.access_token_expires_at) &&
      sponsorAccessTokensEqual(accessToken, row.access_token_hash);
    // Email-only ownership removed (IDOR if applicationId leaks).
    if (!ownsByUser && !ownsByToken) {
      return NextResponse.json(
        { error: "Application not found or access token invalid" },
        { status: 404 }
      );
    }

    if (ownsByToken && accessToken) {
      setSponsorAccessCookie(applicationId, accessToken);
    }

    const reserved = await reserveSlot(slotNumber, applicationId);
    if (!reserved?.ok) {
      return NextResponse.json(
        {
          error:
            reserved?.error === "slot_held" || reserved?.error === "slot_unavailable"
              ? "That slot was just taken. Pick another available frame."
              : "Could not reserve slot",
        },
        { status: 409 }
      );
    }

    await transitionApplication(applicationId, "checkout_pending");

    const site =
      process.env.NEXT_PUBLIC_SITE_URL ||
      process.env.NEXT_PUBLIC_APP_URL ||
      "http://localhost:3000";
    const returnUrl = `${site}/advertise?checkout=success&application=${applicationId}`;
    const email = row.contact_email || session?.user?.email;
    if (!email) {
      return NextResponse.json({ error: "Missing email" }, { status: 400 });
    }

    const client = getDodoClient();
    const discount = getSponsorLaunchDiscountCode();
    const checkoutPayload = {
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: {
        email,
        name:
          (session?.user?.user_metadata?.full_name as string | undefined) ||
          row.brand_name ||
          email,
      },
      return_url: returnUrl,
      metadata: {
        kind: "sponsorship",
        product_kind: "sponsorship",
        sponsor_application_id: applicationId,
        slot_number: String(slotNumber),
        ...(session?.user?.id ? { supabase_user_id: session.user.id } : {}),
        ...(discount ? { launch_discount_code: discount } : {}),
      },
    };

    let checkout: { checkout_url?: string; session_id?: string };
    try {
      checkout = (await client.checkoutSessions.create(
        checkoutPayload as unknown as Parameters<
          typeof client.checkoutSessions.create
        >[0]
      )) as { checkout_url?: string; session_id?: string };
    } catch (e) {
      await db
        .from("sponsor_slots")
        .update({
          status: "available",
          current_application_id: null,
          held_until: null,
          updated_at: new Date().toISOString(),
        })
        .eq("current_application_id", applicationId)
        .eq("status", "held");
      await transitionApplication(applicationId, "draft");
      throw e;
    }

    const { data: existingSub } = await db
      .from("sponsor_subscriptions")
      .select("id")
      .eq("application_id", applicationId)
      .maybeSingle();
    if (existingSub) {
      await db
        .from("sponsor_subscriptions")
        .update({
          dodo_checkout_session_id: checkout.session_id || null,
          dodo_product_id: productId,
          current_status: "checkout_pending",
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingSub.id);
    } else {
      await db.from("sponsor_subscriptions").insert({
        application_id: applicationId,
        dodo_checkout_session_id: checkout.session_id || null,
        dodo_product_id: productId,
        current_status: "checkout_pending",
      });
    }

    return NextResponse.json({
      checkout_url: checkout.checkout_url,
      session_id: checkout.session_id,
      held_until: reserved.held_until,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Checkout failed" },
      { status: 500 }
    );
  }
}
