import { NextResponse } from "next/server";
import { getCheckoutReadiness } from "@/lib/billing/checkout-readiness";
import { canLoadGa } from "@/lib/analytics/config";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Safe operational status — no secrets, paths, or customer data. */
export async function GET() {
  const hasSupabase = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      !String(process.env.NEXT_PUBLIC_SUPABASE_URL).includes("YOUR_PROJECT")
  );
  const readiness = getCheckoutReadiness();

  return NextResponse.json(
    {
      ok: true,
      service: "fayframe",
      time: new Date().toISOString(),
      checks: {
        supabaseConfigured: hasSupabase,
        dodoConfigured: readiness.dodoConfigured,
        paymentsEnvironment: readiness.environment,
        liveProCheckout: readiness.liveProCheckout,
        liveSponsorCheckout: readiness.liveSponsorCheckout,
        /** Fail-closed: false unless env + gates + operator merchant/product/webhook confirms. */
        proCheckoutAvailable: readiness.proCheckoutAvailable,
        merchantVerification: readiness.merchantVerification,
        /** True only when GA kill-switch + measurement ID are present (still consent-gated in UI). */
        gaConfigured: canLoadGa(),
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
