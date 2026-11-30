import Stripe from "stripe";

let stripeClient: Stripe | null = null;

/** Lazy Stripe client — kept temporarily until Dodo migration is fully verified. */
export function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  if (!stripeClient) {
    stripeClient = new Stripe(process.env.STRIPE_SECRET_KEY, {
      apiVersion: "2024-10-28.acacia",
    });
  }
  return stripeClient;
}

/** @deprecated Prefer getStripe() so builds succeed without Stripe env. */
export const stripe = {
  get checkout() {
    return getStripe().checkout;
  },
  get subscriptions() {
    return getStripe().subscriptions;
  },
  get webhooks() {
    return getStripe().webhooks;
  },
} as unknown as Stripe;
