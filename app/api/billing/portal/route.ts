import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { data: profile, error } = await supabase
      .from("profiles")
      .select("dodo_customer_id, id")
      .eq("id", session.user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const customerId = profile?.dodo_customer_id;
    if (!customerId) {
      return NextResponse.json(
        { error: "No Dodo customer is linked to this account yet." },
        { status: 404 }
      );
    }

    // Never accept customer_id from the browser — only from the signed-in profile.
    const apiKey = process.env.DODO_PAYMENTS_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Billing portal is temporarily unavailable." },
        { status: 500 }
      );
    }

    const environment = process.env.DODO_PAYMENTS_ENVIRONMENT || "test_mode";
    const baseUrl =
      environment === "live_mode"
        ? "https://live.dodopayments.com"
        : "https://test.dodopayments.com";

    const response = await fetch(
      `${baseUrl}/customers/${customerId}/customer-portal/session`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.message || "Failed to create portal session" },
        { status: response.status }
      );
    }

    return NextResponse.json({
      portal_url: data.link || data.url || data.portal_url,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Portal failed" },
      { status: 500 }
    );
  }
}
