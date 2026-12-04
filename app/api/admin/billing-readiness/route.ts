import { NextResponse } from "next/server";
import { requireSponsorAdmin } from "@/lib/admin/require-admin";
import { getCheckoutReadiness } from "@/lib/billing/checkout-readiness";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Admin-only checkout readiness checklist.
 * Booleans + machine reason codes only — never secrets or product IDs.
 */
export async function GET() {
  const admin = await requireSponsorAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const readiness = getCheckoutReadiness();

  return NextResponse.json(
    {
      ok: true,
      time: new Date().toISOString(),
      checklist: {
        paymentsEnvironment: readiness.environment,
        liveApiConfigurationPresent: readiness.dodoConfigured,
        merchantVerificationStatus: readiness.merchantVerification,
        merchantLiveConfirmed: readiness.merchantLiveConfirmed,
        proMonthlyCatalogueStatus: readiness.products.proMonthlyCatalogue,
        proYearlyCatalogueStatus: readiness.products.proYearlyCatalogue,
        sponsorshipCatalogueStatus: readiness.products.sponsorCatalogue,
        liveWebhookVerification: readiness.webhookVerification,
        liveWebhookVerified: readiness.liveWebhookVerified,
        proCheckoutGate: readiness.liveProCheckout,
        sponsorshipCheckoutGate: readiness.liveSponsorCheckout,
        proCheckoutAvailable: readiness.proCheckoutAvailable,
        sponsorCheckoutAvailable: readiness.sponsorCheckoutAvailable,
        overallLiveEligible: readiness.overallLiveEligible,
        proBlockReason: readiness.proBlockReason,
        sponsorBlockReason: readiness.sponsorBlockReason,
      },
      notes: [
        "A–F are separate: env configured ≠ app gate ≠ merchant approval ≠ products verified ≠ webhook verified ≠ checkout available.",
        "Merchant / products / webhook Live confirmation flags default false (fail-closed). Set only after Dodo Live clearance.",
        "Product ID presence alone never proves Live purchasability (MERCHANT_NOT_LIVE can still occur).",
        "Keep DODO_LIVE_CHECKOUT_ENABLED and DODO_SPONSOR_LIVE_ENABLED false until overallLiveEligible can be true honestly.",
        "After Vercel Production env changes, Redeploy so the running deployment picks them up.",
      ],
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
