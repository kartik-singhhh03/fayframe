"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import SiteHeader from "@/components/site/site-header";
import AdminNav from "@/components/admin/admin-nav";
import { Button } from "@/components/ui/button";
import type { PromoCampaignRow } from "@/lib/promo-campaigns/types";

type Counts = {
  total: number;
  draft: number;
  scheduled: number;
  active: number;
  paused: number;
  expired: number;
  archived: number;
};

const emptyForm = {
  name: "",
  headline: "Your next creation deserves more.",
  subtitle: "Unlock more creative possibilities with Fayframe Pro.",
  badgeText: "Launch offer",
  description: "",
  discountType: "none",
  discountValue: "",
  discountCode: "",
  eligiblePlan: "pro_monthly",
  ctaLabel: "Get Pro",
  ctaUrl: "/pricing",
  ctaDeepLink: "",
  ctaNewTab: false,
  placement: "homepage_top",
  theme: "forest_ivory",
  showDesktop: true,
  showMobile: true,
  dismissible: true,
  displayFrequency: "once_per_campaign",
  startsAt: "",
  endsAt: "",
  showCountdown: false,
  autoActivate: true,
  autoExpire: true,
  showPurchaseSocialProof: false,
  purchaseMetricType: "active_pro_subscribers",
  socialProofLabel: "creators have upgraded to Fayframe Pro",
};

export default function AdminPromotionsClient() {
  const [rows, setRows] = useState<PromoCampaignRow[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [analytics, setAnalytics] = useState<Record<string, number> | null>(
    null
  );
  const [gates, setGates] = useState<{
    DODO_LIVE_CHECKOUT_ENABLED?: boolean;
    DODO_PAYMENTS_ENVIRONMENT?: string;
  }>({});

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/promotions", { cache: "no-store" });
    if (res.status === 403) {
      setError("Forbidden — sign in with an email in SPONSOR_ADMIN_EMAILS.");
      return;
    }
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to load");
      return;
    }
    setRows(json.campaigns || []);
    setCounts(json.counts || null);
    setGates(json.gates || {});
    setError("");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (filter === "all") return rows;
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const openCreate = () => {
    setEditId(null);
    setForm(emptyForm);
    setShowForm(true);
    setAnalytics(null);
  };

  const openEdit = async (row: PromoCampaignRow) => {
    setEditId(row.id);
    setForm({
      name: row.name,
      headline: row.headline,
      subtitle: row.subtitle || "",
      badgeText: row.badge_text || "",
      description: row.description || "",
      discountType: row.discount_type,
      discountValue:
        row.discount_value != null ? String(row.discount_value) : "",
      discountCode: row.discount_code || "",
      eligiblePlan: row.eligible_plan,
      ctaLabel: row.cta_label,
      ctaUrl: row.cta_url,
      ctaDeepLink: row.cta_deep_link || "",
      ctaNewTab: row.cta_new_tab,
      placement: row.placement,
      theme: row.theme,
      showDesktop: row.show_desktop,
      showMobile: row.show_mobile,
      dismissible: row.dismissible,
      displayFrequency: row.display_frequency,
      startsAt: row.starts_at ? row.starts_at.slice(0, 16) : "",
      endsAt: row.ends_at ? row.ends_at.slice(0, 16) : "",
      showCountdown: row.show_countdown,
      autoActivate: row.auto_activate,
      autoExpire: row.auto_expire,
      showPurchaseSocialProof: row.show_purchase_social_proof,
      purchaseMetricType: row.purchase_metric_type,
      socialProofLabel: row.social_proof_label,
    });
    setShowForm(true);
    const res = await fetch("/api/admin/promotions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "get", id: row.id }),
    });
    const json = await res.json();
    if (res.ok) setAnalytics(json.analytics || null);
  };

  const run = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const payload: Record<string, unknown> = { action, ...extra };
      if (action === "create" || action === "update") {
        Object.assign(payload, {
          ...form,
          id: editId,
          discountValue: form.discountValue,
          startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
          endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
          pages: form.placement === "homepage_top" ? ["/"] : form.placement === "pricing" ? ["/pricing"] : ["/", "/pricing"],
        });
      }
      const res = await fetch("/api/admin/promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");
      setMessage(
        action === "verify_discount"
          ? "Discount marked verified (confirm it exists in Dodo for Pro)."
          : "Saved."
      );
      if (action === "create" || action === "update") setShowForm(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section space-y-6">
        <AdminNav />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="ff-kicker">Admin · Marketing</p>
            <h1 className="text-3xl md:text-5xl">Promotional Campaigns</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Server-scheduled Pro banners · discounts must be Dodo-verified ·
              social proof from live payments only · gates: live checkout{" "}
              {String(gates.DODO_LIVE_CHECKOUT_ENABLED)} · env{" "}
              {gates.DODO_PAYMENTS_ENVIRONMENT || "test_mode"}
            </p>
          </div>
          <Button className="min-h-11" onClick={openCreate}>
            + New campaign
          </Button>
        </div>

        {counts ? (
          <div className="flex flex-wrap gap-2 text-xs">
            {(
              [
                ["total", counts.total],
                ["draft", counts.draft],
                ["scheduled", counts.scheduled],
                ["active", counts.active],
                ["paused", counts.paused],
                ["expired", counts.expired],
                ["archived", counts.archived],
              ] as const
            ).map(([k, v]) => (
              <button
                key={k}
                type="button"
                className="rounded-full border border-border px-3 py-1"
                onClick={() => setFilter(k === "total" ? "all" : k)}
              >
                {k}: {v}
              </button>
            ))}
          </div>
        ) : null}

        {error ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="rounded-xl border border-border bg-surface-sage px-4 py-3 text-sm">
            {message}
          </p>
        ) : null}

        {showForm ? (
          <div className="space-y-4 rounded-2xl border border-border bg-surface p-5">
            <h2 className="text-xl font-semibold">
              {editId ? "Edit campaign" : "Create campaign"}
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {(
                [
                  ["name", "Campaign name"],
                  ["headline", "Headline"],
                  ["subtitle", "Subtitle"],
                  ["badgeText", "Badge text"],
                  ["ctaLabel", "CTA label"],
                  ["ctaUrl", "CTA URL (/pricing or https://)"],
                  ["discountCode", "Promo code (Pro only — not FAYFRAMEFIRST)"],
                  ["discountValue", "Discount value"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="block text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <input
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2"
                    value={String(form[key] ?? "")}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [key]: e.target.value }))
                    }
                  />
                </label>
              ))}
              <label className="block text-sm">
                <span className="text-muted-foreground">Discount type</span>
                <select
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2"
                  value={form.discountType}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, discountType: e.target.value }))
                  }
                >
                  <option value="none">None</option>
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed (USD catalogue)</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-muted-foreground">Eligible plan</span>
                <select
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2"
                  value={form.eligiblePlan}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, eligiblePlan: e.target.value }))
                  }
                >
                  <option value="pro_monthly">Pro Monthly</option>
                  <option value="pro_yearly">Pro Yearly</option>
                  <option value="pro_both">Both Pro plans</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-muted-foreground">Placement</span>
                <select
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2"
                  value={form.placement}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, placement: e.target.value }))
                  }
                >
                  <option value="homepage_top">Homepage top</option>
                  <option value="pricing">Pricing</option>
                  <option value="marketing_selected">Marketing selected</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-muted-foreground">Theme</span>
                <select
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2"
                  value={form.theme}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, theme: e.target.value }))
                  }
                >
                  <option value="forest_ivory">Forest ivory</option>
                  <option value="sage_cream">Sage cream</option>
                  <option value="editorial_dark">Editorial dark</option>
                </select>
              </label>
              <label className="block text-sm">
                <span className="text-muted-foreground">Starts (UTC local input)</span>
                <input
                  type="datetime-local"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2"
                  value={form.startsAt}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, startsAt: e.target.value }))
                  }
                />
              </label>
              <label className="block text-sm">
                <span className="text-muted-foreground">Ends</span>
                <input
                  type="datetime-local"
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2"
                  value={form.endsAt}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, endsAt: e.target.value }))
                  }
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              {(
                [
                  ["showCountdown", "Show countdown (requires end)"],
                  ["showPurchaseSocialProof", "Show verified purchase proof"],
                  ["dismissible", "Dismissible"],
                  ["showDesktop", "Desktop"],
                  ["showMobile", "Mobile"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(form[key])}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [key]: e.target.checked }))
                    }
                  />
                  {label}
                </label>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy}
                onClick={() => run(editId ? "update" : "create")}
              >
                {editId ? "Save changes" : "Create draft"}
              </Button>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setShowForm(false)}
              >
                Cancel
              </Button>
            </div>
            {analytics ? (
              <p className="text-xs text-muted-foreground">
                Analytics — impressions {analytics.impression ?? 0} · clicks{" "}
                {analytics.cta_click ?? 0} · dismiss {analytics.dismiss ?? 0} ·
                checkout {analytics.checkout_start ?? 0} · conversions{" "}
                {analytics.conversion ?? 0} · rate {analytics.conversionRate ?? 0}
                %
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-3">
          {filtered.map((row) => (
            <article
              key={row.id}
              className="rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {row.status} · {row.placement}
                    {row.discount_type !== "none"
                      ? row.discount_verified
                        ? " · discount verified"
                        : " · discount needs verification"
                      : ""}
                  </p>
                  <h3 className="text-lg font-semibold">{row.name}</h3>
                  <p className="text-sm text-muted-foreground">{row.headline}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {row.display_original_price}
                    {row.display_discounted_price
                      ? ` → ${row.display_discounted_price}`
                      : ""}
                    {row.discount_code ? ` · ${row.discount_code}` : ""}
                    {row.ends_at ? ` · ends ${row.ends_at}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => openEdit(row)}>
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => run("publish", { id: row.id })}
                  >
                    Publish
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || row.discount_type === "none"}
                    onClick={() => run("verify_discount", { id: row.id })}
                  >
                    Verify discount
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => run("pause", { id: row.id })}
                  >
                    Pause
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => run("resume", { id: row.id })}
                  >
                    Resume
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => run("duplicate", { id: row.id })}
                  >
                    Duplicate
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => run("archive", { id: row.id })}
                  >
                    Archive
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Permanently delete this campaign and its events?"
                        )
                      ) {
                        void run("delete", { id: row.id });
                      }
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            </article>
          ))}
          {!filtered.length ? (
            <p className="text-sm text-muted-foreground">No campaigns yet.</p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
