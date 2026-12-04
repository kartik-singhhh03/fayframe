"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import {
  FAYFRAME_PLANS,
  FREE_PLAN_FEATURES,
  resolveDisplayPrice,
  type BillingCountry,
  type PlanKey,
} from "@/lib/billing/plans";
import { useUser } from "@/hooks/useUser";
import { useToast } from "@/hooks/use-toast";
import AdSenseSlot from "@/components/ads/adsense-slot";

export default function PricingPage() {
  const { user } = useUser();
  const { toast } = useToast();
  const [loadingPlan, setLoadingPlan] = useState<PlanKey | null>(null);
  const [country, setCountry] = useState<BillingCountry>("OTHER");

  useEffect(() => {
    fetch("/api/geo")
      .then((r) => r.json())
      .then((data) => {
        if (data?.country === "IN" || data?.country === "US") {
          setCountry(data.country);
        } else {
          setCountry("OTHER");
        }
      })
      .catch(() => setCountry("OTHER"));
  }, []);

  const startCheckout = async (planKey: PlanKey) => {
    if (!user) {
      toast({
        title: "Sign in required",
        description: "Open the studio and sign in with Google before upgrading.",
      });
      return;
    }

    setLoadingPlan(planKey);
    try {
      const { data } = await axios.post("/api/billing/checkout", { planKey });
      if (data?.checkout_url) {
        window.location.href = data.checkout_url;
        return;
      }
      throw new Error(data?.error || "Missing checkout URL");
    } catch (error) {
      toast({
        title: "Checkout unavailable",
        description:
          error instanceof Error
            ? error.message
            : "Could not start Dodo checkout. Check server configuration.",
        variant: "destructive",
      });
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section">
        <p className="ff-kicker">Pricing</p>
        <h1 className="text-4xl md:text-6xl">Free tools. Pro when you need more.</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Core Text Behind Image and basic Remove Background stay free. Pro unlocks
          advanced mask refinement, premium styles, PDF and HD export. Checkout is
          Dodo Payments only — amounts shown are likely local catalogue prices;
          the final charge is resolved by Dodo for your billing country.
        </p>
        {country === "IN" && (
          <p className="mt-2 text-sm text-muted-foreground">
            Showing India catalogue: ₹149 / month · ₹999 / year (Dodo localized
            pricing for country IN).
          </p>
        )}
        {country !== "IN" && (
          <p className="mt-2 text-sm text-muted-foreground">
            Showing USD catalogue: $2.99 / month · $24.99 / year. Other countries
            may use Dodo adaptive currency at checkout when enabled.
          </p>
        )}

        <div className="ff-pricing-grid">
          <div className="ff-price-card">
            <h2 className="text-xl font-semibold">Free</h2>
            <p className="mt-2 text-4xl font-semibold">$0</p>
            <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
              {FREE_PLAN_FEATURES.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Button asChild className="mt-8 min-h-12" variant="outline">
              <Link href="/studio">Start free</Link>
            </Button>
            <Button asChild className="mt-2 min-h-12" variant="ghost">
              <Link href="/remove-background">Remove Background</Link>
            </Button>
          </div>

          {FAYFRAME_PLANS.map((plan) => {
            const price = resolveDisplayPrice(plan, country);
            return (
              <div
                key={plan.key}
                className="ff-price-card"
                data-highlighted={plan.highlighted ? "true" : "false"}
              >
                <h2 className="text-xl font-semibold">{plan.name}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plan.description}
                </p>
                <p className="mt-4 text-4xl font-semibold">
                  {price.display}
                  <span className="ml-2 text-sm font-normal text-muted-foreground">
                    /{plan.interval === "year" ? "year" : "month"} ·{" "}
                    {price.currency}
                  </span>
                </p>
                {plan.key === "pro_yearly" && country !== "IN" && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {plan.monthlyEquivalentDisplay} · {plan.savingsLabel}
                  </p>
                )}
                {plan.key === "pro_yearly" && country === "IN" && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    ₹999 billed annually (India localized catalogue).
                  </p>
                )}
                <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
                  {plan.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                <Button
                  className="mt-8 min-h-12"
                  disabled={loadingPlan === plan.key}
                  onClick={() => startCheckout(plan.key)}
                >
                  {loadingPlan === plan.key ? "Redirecting…" : "Get Pro"}
                </Button>
                <p className="mt-3 text-xs text-muted-foreground">
                  Recurring Dodo subscription. Live checkout stays gated until
                  provider clearance (`DODO_LIVE_CHECKOUT_ENABLED`).
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="ff-section border-t border-border">
        <AdSenseSlot placement="landing" className="mx-auto max-w-3xl" />
      </section>
    </div>
  );
}
