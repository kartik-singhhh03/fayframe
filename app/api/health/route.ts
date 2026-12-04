import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Safe operational status — no secrets, paths, or customer data. */
export async function GET() {
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      !String(process.env.NEXT_PUBLIC_SUPABASE_URL).includes("YOUR_PROJECT")
  );
  const hasDodo = Boolean(process.env.DODO_PAYMENTS_API_KEY);
  const livePro = process.env.DODO_LIVE_CHECKOUT_ENABLED === "true";
  const liveSponsor = process.env.DODO_SPONSOR_LIVE_ENABLED === "true";
  const envMode = process.env.DODO_PAYMENTS_ENVIRONMENT || "test_mode";
  // Test mode may create checkouts; live mode requires the live gate.
  const proCheckoutAvailable =
    hasDodo && (envMode !== "live_mode" || livePro);

  return NextResponse.json(
    {
      ok: true,
      service: "fayframe",
      time: new Date().toISOString(),
      checks: {
        supabaseConfigured: hasSupabase,
        dodoConfigured: hasDodo,
        liveProCheckout: livePro,
        liveSponsorCheckout: liveSponsor,
        proCheckoutAvailable,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
