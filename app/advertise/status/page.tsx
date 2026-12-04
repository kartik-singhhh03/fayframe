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
  requested_changes: string | null;
  payment_deadline: string | null;
  campaign_end: string | null;
  destination_url: string;
  contact_email: string;
  additional_notes: string | null;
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
  const [busy, setBusy] = useState(false);
  const [editBrand, setEditBrand] = useState("");
  const [editTagline, setEditTagline] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [logoPath, setLogoPath] = useState("");
  const [message, setMessage] = useState("");

  const loadStatus = async () => {
    const statusRes = await fetch("/api/sponsors/guest");
    const statusData = await statusRes.json();
    if (!statusRes.ok) {
      throw new Error(
        statusData.error ||
          "No sponsorship session found. Open the link from your email, or re-apply."
      );
    }
    const a = statusData.application as AppStatus;
    setApp(a);
    setEditBrand(a.brand_name);
    setEditTagline(a.tagline);
    setEditUrl(a.destination_url);
    setEditNotes(a.additional_notes || "");
  };

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      setLoading(true);
      setError("");
      try {
        const hash =
          typeof window !== "undefined" ? window.location.hash.slice(1) : "";
        if (hash) {
          const decoded = decodeURIComponent(hash);
          const res = await fetch("/api/sponsors/guest/exchange", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ bundle: decoded }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Could not open status link");
          window.history.replaceState(null, "", "/advertise/status");
        }

        await loadStatus();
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

  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/sponsors/logo", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Logo upload failed");
      return;
    }
    setLogoPath(data.path);
  };

  const resubmit = async () => {
    if (!app) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/sponsors/guest/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicationId: app.id,
          brandName: editBrand,
          tagline: editTagline,
          destinationUrl: editUrl,
          notes: editNotes,
          ...(logoPath ? { logoPrivatePath: logoPath } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      setMessage("Updates submitted — back in pending review. No payment taken.");
      await loadStatus();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Update failed");
    } finally {
      setBusy(false);
    }
  };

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
            Guest access via secure cookie. Your brand stays hidden until
            approval and verified payment.
          </p>
        </div>

        {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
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
        {message && (
          <p className="rounded-lg border border-border bg-surface-sage px-3 py-2 text-sm">
            {message}
          </p>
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
            {app.payment_deadline &&
              ["approved_awaiting_payment", "checkout_pending"].includes(
                app.application_status
              ) && (
                <p className="text-sm text-muted-foreground">
                  Pay by {new Date(app.payment_deadline).toLocaleString()} using
                  the secure link in your approval email.
                </p>
              )}
            {app.requested_changes && (
              <p className="text-sm text-amber-900">
                Changes requested: {app.requested_changes}
              </p>
            )}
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

            {app.application_status === "changes_requested" && (
              <div className="space-y-3 border-t border-border pt-4">
                <h2 className="text-sm font-semibold text-forest">
                  Update your application
                </h2>
                <label className="grid gap-1 text-sm">
                  <span className="text-muted-foreground">Brand name</span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-background px-3"
                    maxLength={16}
                    value={editBrand}
                    onChange={(e) => setEditBrand(e.target.value)}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="text-muted-foreground">Tagline</span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-background px-3"
                    maxLength={25}
                    value={editTagline}
                    onChange={(e) => setEditTagline(e.target.value)}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="text-muted-foreground">Website</span>
                  <input
                    className="min-h-11 rounded-md border border-border bg-background px-3"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="text-muted-foreground">Notes</span>
                  <textarea
                    className="min-h-[5rem] rounded-md border border-border bg-background px-3 py-2"
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                  />
                </label>
                <div className="grid gap-1 text-sm">
                  <span className="text-muted-foreground">
                    New logo (optional — previous kept until you save)
                  </span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                    onChange={(e) => void onLogo(e.target.files?.[0])}
                  />
                </div>
                <Button
                  className="min-h-11"
                  disabled={busy}
                  onClick={() => void resubmit()}
                >
                  {busy ? "Saving…" : "Resubmit for review"}
                </Button>
              </div>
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
