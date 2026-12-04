"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE } from "@/lib/billing/checkout-readiness";
import { track } from "@/lib/analytics/track";
import { AnalyticsEvents } from "@/lib/analytics/events";

/**
 * Approval payment landing — reads applicationId.paymentToken from hash,
 * then creates Dodo checkout. Redirect success is not proof of payment.
 */
export default function AdvertisePayPage() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function start() {
      setBusy(true);
      setError("");
      try {
        const hash =
          typeof window !== "undefined" ? window.location.hash.slice(1) : "";
        if (!hash) {
          throw new Error(
            "Missing payment link. Open the secure link from your approval email."
          );
        }
        const decoded = decodeURIComponent(hash);
        const dot = decoded.indexOf(".");
        if (dot <= 0) throw new Error("Invalid payment link");
        const applicationId = decoded.slice(0, dot);
        const paymentToken = decoded.slice(dot + 1);
        if (!applicationId || !paymentToken) {
          throw new Error("Invalid payment link");
        }

        // Clear hash so token is not left in the address bar / history.
        window.history.replaceState(null, "", "/advertise/pay");

        track(AnalyticsEvents.campaign_checkout_started, {
          surface: "sponsor",
        });
        const res = await fetch("/api/sponsors/checkout", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ applicationId, paymentToken }),
        });
        const data = await res.json();
        if (!res.ok) {
          const msg = String(data.error || "");
          if (
            res.status === 403 ||
            /temporarily unavailable|MERCHANT_NOT_LIVE|checkout/i.test(msg)
          ) {
            throw new Error(CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE);
          }
          throw new Error(
            /product_id|DODO_|webhook|environment/i.test(msg)
              ? CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE
              : msg || "Could not start checkout"
          );
        }
        if (!data.checkout_url) {
          throw new Error(
            "Checkout could not start. Please try again or contact support."
          );
        }
        if (!cancelled) {
          window.location.href = data.checkout_url;
        }
      } catch (e) {
        if (!cancelled) {
          const raw = e instanceof Error ? e.message : "Payment start failed";
          setError(
            /product_id|DODO_|webhook|MERCHANT_NOT_LIVE|status code/i.test(raw)
              ? CUSTOMER_SPONSOR_CHECKOUT_UNAVAILABLE
              : raw
          );
          setBusy(false);
        }
      }
    }

    void start();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section mx-auto max-w-lg space-y-4">
        <p className="ff-kicker">Sponsorship</p>
        <h1 className="text-3xl text-forest">Complete payment</h1>
        {busy && !error && (
          <p className="text-sm text-muted-foreground">
            Opening secure Dodo checkout…
          </p>
        )}
        {error && (
          <div className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-3 text-sm text-destructive">
            <p>{error}</p>
            <p className="text-muted-foreground">
              Returning from checkout is not proof of payment — we activate your
              ad only after Dodo confirms payment.
            </p>
            <Button asChild variant="outline" className="min-h-11">
              <Link href="/advertise">Back to advertise</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
