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

export default function PricingPage() {
  const { user } = useUser();
  const { toast } = useToast();
  const [campaignId, setCampaignId] = useState("");
  const [loadingPlan, setLoadingPlan] = useState<PlanKey | null>(null);
  const [country, setCountry] = useState<BillingCountry>("OTHER");
  const [checkoutAvailable, setCheckoutAvailable] = useState(true);

  useEffect(() => {
    try {
      setCampaignId(
        new URLSearchParams(window.location.search).get("campaign") || ""
      );
    } catch {
      setCampaignId("");
    }
  }, []);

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

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((data) => {
        // Available in test mode always; in live mode only when live Pro checkout is on.
        if (typeof data?.checks?.proCheckoutAvailable === "boolean") {
          setCheckoutAvailable(data.checks.proCheckoutAvailable);
        }
      })
      .catch(() => setCheckoutAvailable(true));
  }, []);

  const startCheckout = async (planKey: PlanKey) => {
    if (!checkoutAvailable) {
      toast({
        title: "Checkout unavailable",
        description:
          "Pro checkout is temporarily unavailable while billing setup is being finalized.",
      });
      return;
    }
    if (!user) {
      toast({
        title: "Sign in required",
        description: "Open your account and sign in with Google before upgrading.",
      });
      return;
    }

    setLoadingPlan(planKey);
    try {
      const { data } = await axios.post("/api/billing/checkout", {
        planKey,
        ...(campaignId ? { campaignId } : {}),
      });
      if (data?.checkout_url) {
        window.location.href = data.checkout_url;
        return;
      }
      throw new Error(data?.error || "Missing checkout URL");
    } catch (error) {
      const raw =
        axios.isAxiosError(error) && error.response?.data?.error
          ? String(error.response.data.error)
          : error instanceof Error
            ? error.message
            : "Could not start checkout.";
      const safe = /DODO_|LIVE_CHECKOUT|environment variable/i.test(raw)
        ? "Pro checkout is temporarily unavailable. Free tools remain available."
        : raw;
      toast({
        title: "Checkout unavailable",
        description: safe,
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
        <h1 className="text-4xl md:text-6xl leading-[1.08]">
          Free tools. Pro when you need more.
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground leading-relaxed">
          Core Text Behind Image and basic Remove Background stay free. Pro unlocks
          advanced mask refinement, premium styles, PDF and HD export. Final
          charges are processed securely at checkout for your billing country.
        </p>
        {country === "IN" && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Showing India catalogue: ₹149 / month · ₹999 / year.
          </p>
        )}
        {country !== "IN" && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Showing USD catalogue: $2.99 / month · $24.99 / year. Other countries
            may see localized currency at checkout.
          </p>
        )}

        {!checkoutAvailable && (
          <p
            className="mt-6 max-w-2xl rounded-2xl border border-border bg-surface-sage/60 px-4 py-3 text-sm leading-relaxed text-forest"
            role="status"
          >
            Pro checkout is temporarily unavailable while billing setup is being
            finalized. Our free creative tools remain available.
          </p>
        )}

        <div className="ff-pricing-grid">
          <div className="ff-price-card">
            <h2 className="text-xl font-semibold">Free</h2>
            <p className="mt-2 text-4xl font-semibold leading-none">$0</p>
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
                <p className="mt-4 text-4xl font-semibold leading-none">
                  {price.display}
                  <span className="ml-2 text-sm font-normal leading-normal text-muted-foreground">
                    /{plan.interval === "year" ? "year" : "month"} ·{" "}
                    {price.currency}
                  </span>
                </p>
                {plan.key === "pro_yearly" && country !== "IN" && (
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {plan.monthlyEquivalentDisplay} · {plan.savingsLabel}
                  </p>
                )}
                {plan.key === "pro_yearly" && country === "IN" && (
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    ₹999 billed annually.
                  </p>
                )}
                <ul className="mt-6 space-y-2 text-sm text-muted-foreground">
                  {plan.features.map((feature) => (
                    <li key={feature}>{feature}</li>
                  ))}
                </ul>
                {checkoutAvailable ? (
                  <Button
                    className="mt-8 min-h-12"
                    disabled={loadingPlan === plan.key}
                    onClick={() => startCheckout(plan.key)}
                  >
                    {loadingPlan === plan.key ? "Redirecting…" : "Get Pro"}
                  </Button>
                ) : (
                  <Button className="mt-8 min-h-12" disabled>
                    Temporarily unavailable
                  </Button>
                )}
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  {checkoutAvailable
                    ? "Monthly or yearly subscription. Cancel anytime from your account billing portal."
                    : "Free tools stay available while Pro checkout is being finalized."}
                </p>
              </div>
            );
          })}
        </div>
      </section>

    </div>
  );
}
