import type { Stripe } from "stripe";
import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { createServiceSupabase } from "@/lib/billing/entitlements";

/** Legacy Stripe webhook — retained until Dodo is verified. Prefer /api/billing/webhook. */
export async function POST(req: Request) {
  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(
      await (await req.blob()).text(),
      req.headers.get("stripe-signature") as string,
      process.env.STRIPE_WEBHOOK_SECRET as string
    );
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : "Unknown error";
    console.log(`Stripe webhook error: ${errorMessage}`);
    return NextResponse.json(
      { message: `Webhook Error: ${errorMessage}` },
      { status: 400 }
    );
  }

  const permittedEvents = [
    "checkout.session.completed",
    "payment_intent.succeeded",
    "payment_intent.payment_failed",
  ];

  if (permittedEvents.includes(event.type)) {
    try {
      if (event.type === "checkout.session.completed") {
        const stripeData = event.data.object as Stripe.Checkout.Session;
        const supabaseAdmin = createServiceSupabase();
        await supabaseAdmin
          .from("profiles")
          .update({
            paid: true,
            subscription_id: stripeData.subscription as string,
          })
          .eq("id", stripeData.metadata?.user_id || "");
      }
    } catch (error) {
      console.log(error);
      return NextResponse.json(
        { message: "Webhook handler failed" },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ message: "Received" }, { status: 200 });
}
