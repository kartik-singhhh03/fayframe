"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";

type AppStatus = {
  id: string;
  brand_name: string;
  tagline: string;
  slot_number: number;
  application_status: string;
  rejection_reason: string | null;
  campaign_end: string | null;
  destination_url: string;
  contact_email: string;
  sponsor_subscriptions?: Array<{
    current_status: string;
    current_period_end: string | null;
    cancel_at_period_end: boolean;
  }>;
  sponsor_payments?: Array<{
    payment_status: string;
    refund_status: string | null;
    amount_minor: number | null;
    currency: string | null;
  }>;
};

export default function AdvertiseStatusPage() {
  const [app, setApp] = useState<AppStatus | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      setLoading(true);
      setError("");
      try {
        // Hash fragment: applicationId.token — never sent as referrer query.
        const hash = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
        if (hash) {
          const decoded = decodeURIComponent(hash);
          const res = await fetch("/api/sponsors/guest/exchange", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bundle: decoded }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Could not open status link");
          // Clear hash so token is not left in history longer than needed.
          window.history.replaceState(null, "", "/advertise/status");
        }

        const statusRes = await fetch("/api/sponsors/guest");
        const statusData = await statusRes.json();
        if (!statusRes.ok) {
          throw new Error(
            statusData.error ||
              "No sponsorship session found. Open the link from your email, or re-apply."
          );
        }
        if (!cancelled) setApp(statusData.application);
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load status");
          setApp(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const sub = app?.sponsor_subscriptions?.[0];
  const pay = app?.sponsor_payments?.[0];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section max-w-2xl space-y-6">
        <div>
          <p className="ff-kicker">Sponsorship</p>
          <h1 className="text-3xl md:text-4xl">Application status</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Guest access via secure cookie. Your brand stays hidden until an
            admin approves it.
          </p>
        </div>

        {loading && (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}
        {error && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
            <div className="mt-3">
              <Button asChild variant="outline" className="min-h-11">
                <Link href="/advertise">Back to advertise</Link>
              </Button>
            </div>
          </div>
        )}

        {app && (
          <div className="space-y-4 rounded-2xl border border-border bg-surface p-5">
            <p className="font-semibold text-forest">
              Slot {String(app.slot_number).padStart(2, "0")} · {app.brand_name}
            </p>
            <p className="text-sm text-muted-foreground">{app.tagline}</p>
            <p className="text-sm">
              Status:{" "}
              <strong>{app.application_status.replace(/_/g, " ")}</strong>
            </p>
            {app.rejection_reason && (
              <p className="text-sm text-destructive">{app.rejection_reason}</p>
            )}
            {sub && (
              <p className="text-sm text-muted-foreground">
                Subscription: {sub.current_status}
                {sub.current_period_end
                  ? ` · paid through ${new Date(sub.current_period_end).toLocaleDateString()}`
                  : ""}
                {sub.cancel_at_period_end ? " · cancels at period end" : ""}
              </p>
            )}
            {pay && (
              <p className="text-sm text-muted-foreground">
                Payment: {pay.payment_status}
                {pay.refund_status ? ` · refund ${pay.refund_status}` : ""}
              </p>
            )}
            {app.campaign_end && (
              <p className="text-sm text-muted-foreground">
                Campaign end: {new Date(app.campaign_end).toLocaleString()}
              </p>
            )}
            <Button asChild className="min-h-11">
              <Link href="/advertise">Return to advertise</Link>
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
