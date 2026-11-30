import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createServiceSupabase } from "@/lib/billing/entitlements";

/** Legacy Stripe cancel — retained until Dodo portal is verified. */
export async function POST(req: Request) {
  try {
    const { subscription_id } = await req.json();
    await getStripe().subscriptions.cancel(subscription_id);

    const supabaseAdmin = createServiceSupabase();
    const { error } = await supabaseAdmin
      .from("profiles")
      .update({
        paid: false,
        subscription_id: null,
      })
      .eq("subscription_id", subscription_id);

    if (error) {
      throw new Error(`Supabase update error: ${error.message}`);
    }

    return NextResponse.json({ message: "Subscription cancelled successfully" });
  } catch (error) {
    console.error("Error cancelling subscription:", error);
    return NextResponse.json({ error }, { status: 500 });
  }
}
