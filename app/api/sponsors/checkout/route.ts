import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDodoClient } from "@/lib/billing/dodo";
import {
  CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE,
  getCheckoutReadiness,
  isMerchantNotLiveError,
  logCheckoutBlocked,
} from "@/lib/billing/checkout-readiness";
import { rateLimit } from "@/lib/billing/rate-limit";
import {
  isSponsorTokenExpired,
  readSponsorAccessCookie,
  setSponsorAccessCookie,
  sponsorAccessTokensEqual,
} from "@/lib/sponsors/access-token";
import { absoluteAppUrl } from "@/lib/app-base-url";
import {
  getSponsorLaunchDiscountCode,
  getSponsorProductId,
} from "@/lib/sponsors/pricing";
import {
  expireUnpaidApprovals,
  serviceDb,
  transitionApplication,
} from "@/lib/sponsors/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Checkout only after admin approval.
 * Requires approved_awaiting_payment (or checkout_pending retry) + payment token.
 * Never trusts client-supplied price/product/currency.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body?.product_id || body?.price || body?.amount || body?.discount) {
      return NextResponse.json(
        { error: "Client-supplied pricing is not allowed" },
        { status: 400 }
      );
    }

    const readiness = getCheckoutReadiness();
    if (!readiness.sponsorCheckoutAvailable) {
      logCheckoutBlocked({
        surface: "sponsor",
        reason: readiness.sponsorBlockReason || "sponsor_checkout_unavailable",
      });
      return NextResponse.json(
        { error: CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE },
        { status: 403 }
      );
    }

    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const applicationId = String(body.applicationId || "");
    const paymentToken = String(body.paymentToken || "");
    const bodyAccessToken = String(body.accessToken || "");
    const cookieCreds = readSponsorAccessCookie();
    const cookieToken =
      cookieCreds?.applicationId === applicationId ? cookieCreds.token : "";
    const accessToken = bodyAccessToken || cookieToken;

    if (!applicationId) {
      return NextResponse.json({ error: "Invalid application" }, { status: 400 });
    }
    if (!paymentToken && !session?.user && !accessToken) {
      return NextResponse.json(
        { error: "Missing payment or access token" },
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
      logCheckoutBlocked({
        surface: "sponsor",
        reason: "sponsor_product_id_missing",
      });
      return NextResponse.json(
        { error: CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE },
        { status: 503 }
      );
    }

    await expireUnpaidApprovals();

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
    const ownsByAccess =
      Boolean(accessToken) &&
      !isSponsorTokenExpired(row.access_token_expires_at) &&
      sponsorAccessTokensEqual(accessToken, row.access_token_hash);
    const ownsByPayment =
      Boolean(paymentToken) &&
      !isSponsorTokenExpired(row.payment_token_expires_at) &&
      sponsorAccessTokensEqual(paymentToken, row.payment_token_hash);

    if (!ownsByUser && !ownsByAccess && !ownsByPayment) {
      return NextResponse.json(
        { error: "Application not found or payment link invalid" },
        { status: 404 }
      );
    }

    // Payment link is required for post-approval checkout (single-application scoped).
    if (!ownsByPayment) {
      return NextResponse.json(
        {
          error:
            "Open the secure payment link from your approval email to continue. Payment links are single-use and expire after 48 hours.",
        },
        { status: 403 }
      );
    }

    if (
      !["approved_awaiting_payment", "checkout_pending"].includes(
        row.application_status
      )
    ) {
      if (row.application_status === "approved_payment_expired") {
        return NextResponse.json(
          {
            error:
              "Your payment window expired. Contact us or submit a new request so we can reapprove.",
          },
          { status: 410 }
        );
      }
      if (row.application_status === "active") {
        return NextResponse.json(
          { error: "This sponsorship is already active." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        {
          error:
            "Checkout is only available after your sponsorship is approved. Submit a request first — no payment is required to apply.",
        },
        { status: 400 }
      );
    }

    if (
      row.payment_deadline &&
      Date.parse(String(row.payment_deadline)) <= Date.now()
    ) {
      await expireUnpaidApprovals();
      return NextResponse.json(
        { error: "Payment deadline passed. The slot hold was released." },
        { status: 410 }
      );
    }

    // Slot must still be reserved for this application
    if (row.slot_id) {
      const { data: slot } = await db
        .from("sponsor_slots")
        .select("*")
        .eq("id", row.slot_id)
        .maybeSingle();
      if (!slot || slot.current_application_id !== applicationId) {
        return NextResponse.json(
          {
            error:
              "This slot is no longer reserved for your application. Ask an admin to reapprove or submit a new request.",
          },
          { status: 409 }
        );
      }
    }

    if (accessToken) {
      setSponsorAccessCookie(applicationId, accessToken);
    }

    const email = row.contact_email || session?.user?.email;
    if (!email) {
      return NextResponse.json({ error: "Missing email" }, { status: 400 });
    }

    const snapshot = (row.approved_pricing_snapshot || {}) as {
      currency?: string;
      intro_amount_minor?: number;
      recurring_amount_minor?: number;
      dodo_product_id?: string;
    };
    if (snapshot.dodo_product_id && snapshot.dodo_product_id !== productId) {
      return NextResponse.json(
        { error: "Approved product configuration mismatch — contact support." },
        { status: 500 }
      );
    }

    await transitionApplication(applicationId, "checkout_pending");

    const returnUrl = absoluteAppUrl(
      `/advertise/status?checkout=success&application=${encodeURIComponent(applicationId)}`
    );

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
      // Pre-apply founding discount; hide the field so customers cannot swap codes.
      ...(discount
        ? {
            discount_codes: [discount],
            feature_flags: { allow_discount_code: false },
          }
        : {}),
      metadata: {
        kind: "sponsorship",
        product_kind: "sponsorship",
        sponsor_application_id: applicationId,
        slot_number: String(row.slot_number),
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
      // Restore awaiting-payment so advertiser can retry within deadline
      try {
        await transitionApplication(applicationId, "approved_awaiting_payment");
      } catch {
        /* ignore */
      }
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
          currency: row.currency,
          amount_minor: row.recurring_amount_minor,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingSub.id);
    } else {
      await db.from("sponsor_subscriptions").insert({
        application_id: applicationId,
        dodo_checkout_session_id: checkout.session_id || null,
        dodo_product_id: productId,
        current_status: "checkout_pending",
        currency: row.currency,
        amount_minor: row.recurring_amount_minor,
      });
    }

    return NextResponse.json({
      checkout_url: checkout.checkout_url,
      session_id: checkout.session_id,
      payment_deadline: row.payment_deadline,
    });
  } catch (error) {
    if (isMerchantNotLiveError(error)) {
      logCheckoutBlocked({
        surface: "sponsor",
        reason: "merchant_not_live",
      });
      return NextResponse.json(
        {
          error: CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE,
          code: "merchant_not_live",
        },
        { status: 403 }
      );
    }
    return NextResponse.json(
      { error: CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE },
      { status: 503 }
    );
  }
}
