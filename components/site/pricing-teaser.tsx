"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  FAYFRAME_PLANS,
  FREE_PLAN_FEATURES,
  resolveDisplayPrice,
  type BillingCountry,
} from "@/lib/billing/plans";

export default function PricingTeaser() {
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

  const monthly = FAYFRAME_PLANS.find((p) => p.key === "pro_monthly")!;
  const yearly = FAYFRAME_PLANS.find((p) => p.key === "pro_yearly")!;
  const monthlyPrice = resolveDisplayPrice(monthly, country);
  const yearlyPrice = resolveDisplayPrice(yearly, country);

  return (
    <section
      id="pricing-teaser"
      className="ff-product-section border-t border-border"
      aria-labelledby="pricing-heading"
    >
      <p className="ff-kicker">Free versus Pro</p>
      <h2 id="pricing-heading" className="ff-product-title">
        Start free. Go Pro when you need more.
      </h2>
      <p className="ff-product-desc max-w-2xl">
        Basic Text Behind Image and Remove Background stay free. Pro is a
        recurring Dodo subscription for advanced tools already in the product —
        not a sponsor purchase.
      </p>

      <div className="ff-home-pricing mt-8">
        <div className="ff-home-price-card">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sage-dark">
            Free
          </p>
          <p className="mt-2 text-3xl font-semibold text-forest">$0</p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {FREE_PLAN_FEATURES.slice(0, 4).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <Button asChild variant="outline" className="mt-6 min-h-12 w-full rounded-full">
            <Link href="/studio">Start free</Link>
          </Button>
        </div>

        <div className="ff-home-price-card is-pro">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-sage-dark">
            Fayframe Pro
          </p>
          <p className="mt-2 text-3xl font-semibold text-forest">
            {monthlyPrice.display}
            <span className="ml-1 text-sm font-normal text-muted-foreground">
              /month
            </span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            or {yearlyPrice.display}/year · {monthlyPrice.currency} catalogue
          </p>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            {monthly.features.slice(0, 5).map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
          <Button asChild className="mt-6 min-h-12 w-full rounded-full">
            <Link href="/pricing">Get Pro</Link>
          </Button>
          <p className="mt-3 text-xs text-muted-foreground">
            Recurring subscription via Dodo. Live checkout stays gated until
            provider clearance.
          </p>
        </div>
      </div>
    </section>
  );
}
