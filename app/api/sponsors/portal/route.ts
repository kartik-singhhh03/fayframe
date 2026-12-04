import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { serviceDb } from "@/lib/sponsors/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const supabase = createRouteHandlerClient({ cookies });
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const body = await req.json();
  const applicationId = String(body.applicationId || "");
  const db = serviceDb();
  const { data: app } = await db
    .from("sponsor_applications")
    .select("id,user_id")
    .eq("id", applicationId)
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (!app) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const { data: sub } = await db
    .from("sponsor_subscriptions")
    .select("dodo_customer_id")
    .eq("application_id", applicationId)
    .maybeSingle();

  const customerId = sub?.dodo_customer_id;
  if (!customerId) {
    return NextResponse.json(
      { error: "No Dodo customer on this sponsorship yet" },
      { status: 400 }
    );
  }

  const env =
    process.env.DODO_PAYMENTS_ENVIRONMENT === "live_mode" ? "live" : "test";
  const apiKey = process.env.DODO_PAYMENTS_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Dodo not configured" }, { status: 500 });
  }

  const res = await fetch(
    `https://${env}.dodopayments.com/customers/${customerId}/customer-portal/session`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({}),
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return NextResponse.json(
      { error: data.message || "Could not open portal" },
      { status: 502 }
    );
  }

  return NextResponse.json({
    url: data.link || data.url || data.portal_url,
  });
}
