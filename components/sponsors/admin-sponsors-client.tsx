"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/site/site-header";
import AdminNav from "@/components/admin/admin-nav";
import { Button } from "@/components/ui/button";
import SponsorCard from "@/components/sponsors/sponsor-card";
import { cn } from "@/lib/utils";

type AppRow = {
  id: string;
  brand_name: string;
  tagline: string;
  destination_url: string;
  contact_email: string;
  slot_number: number;
  application_status: string;
  logo_public_url: string | null;
  logo_private_path: string | null;
  logo_preview_url?: string | null;
  rejection_reason: string | null;
  additional_notes: string | null;
  requested_changes: string | null;
  submission_channel: string | null;
  currency: string | null;
  intro_amount_minor: number | null;
  recurring_amount_minor: number | null;
  payment_deadline: string | null;
  created_at: string;
};

type TabId =
  | "new"
  | "changes"
  | "awaiting_payment"
  | "active"
  | "rejected"
  | "expired"
  | "cancelled";

const TABS: { id: TabId; label: string; statuses: string[] }[] = [
  { id: "new", label: "New requests", statuses: ["pending_review"] },
  { id: "changes", label: "Changes requested", statuses: ["changes_requested"] },
  {
    id: "awaiting_payment",
    label: "Approved — awaiting payment",
    statuses: ["approved_awaiting_payment", "checkout_pending"],
  },
  { id: "active", label: "Active sponsors", statuses: ["active", "paused"] },
  {
    id: "rejected",
    label: "Rejected",
    statuses: ["rejected", "rejected_refund_pending", "rejected_refunded"],
  },
  {
    id: "expired",
    label: "Expired",
    statuses: ["approved_payment_expired", "expired"],
  },
  {
    id: "cancelled",
    label: "Cancelled",
    statuses: ["cancelled", "slot_conflict_refund", "payment_failed"],
  },
];

function formatMoney(minor: number | null, currency: string | null) {
  if (minor == null) return "—";
  const cur = currency || "USD";
  const major = minor / 100;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: cur,
    }).format(major);
  } catch {
    return `${cur} ${major}`;
  }
}

export default function AdminSponsorsClient() {
  const search = useSearchParams();
  const [apps, setApps] = useState<AppRow[]>([]);
  const [slots, setSlots] = useState<unknown[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reason, setReason] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<TabId>("new");
  const [showManual, setShowManual] = useState(false);
  const [manual, setManual] = useState({
    brandName: "",
    tagline: "",
    destinationUrl: "",
    email: "",
    slotNumber: 1,
    notes: "",
    country: "OTHER" as "IN" | "OTHER",
    logoPrivatePath: "",
  });
  const [editId, setEditId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    brandName: "",
    tagline: "",
    destinationUrl: "",
    email: "",
    slotNumber: 1,
    notes: "",
  });

  const load = useCallback(async () => {
    setError("");
    const focus = search.get("application");
    const res = await fetch(
      focus
        ? `/api/sponsors/admin?application=${encodeURIComponent(focus)}`
        : "/api/sponsors/admin"
    );
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Forbidden — set SPONSOR_ADMIN_EMAILS");
      return;
    }
    setApps(data.applications || []);
    setSlots(data.slots || []);
    if (focus && data.applications?.length) {
      const found = (data.applications as AppRow[]).find((a) => a.id === focus);
      if (found) {
        const match = TABS.find((t) =>
          t.statuses.includes(found.application_status)
        );
        if (match) setTab(match.id);
      }
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (
    applicationId: string,
    action: string,
    extra: Record<string, unknown> = {}
  ) => {
    setError("");
    setMessage("");
    const res = await fetch("/api/sponsors/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId,
        action,
        reason: reason[applicationId] || "",
        ...extra,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Action failed");
      return;
    }
    setMessage(
      action === "approve"
        ? "Approved — payment link emailed to advertiser."
        : "Saved."
    );
    setEditId(null);
    await load();
  };

  const createManual = async () => {
    setError("");
    const res = await fetch("/api/sponsors/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_manual", ...manual }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Could not add request");
      return;
    }
    setShowManual(false);
    setMessage("Manual request added to New requests.");
    setTab("new");
    await load();
  };

  const filtered = useMemo(() => {
    const statuses = TABS.find((t) => t.id === tab)?.statuses || [];
    return apps.filter((a) => statuses.includes(a.application_status));
  }, [apps, tab]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of TABS) {
      map[t.id] = apps.filter((a) =>
        t.statuses.includes(a.application_status)
      ).length;
    }
    return map;
  }, [apps]);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section space-y-8">
        <AdminNav />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="ff-kicker">Admin</p>
            <h1 className="text-3xl md:text-5xl">Sponsorships</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Review first — payment only after you approve · {slots.length} slots
            </p>
          </div>
          <Button
            className="min-h-11"
            variant="outline"
            onClick={() => setShowManual((v) => !v)}
          >
            Add request manually
          </Button>
        </div>

        {error && (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        {message && (
          <p className="rounded-lg border border-border bg-surface-sage px-3 py-2 text-sm">
            {message}
          </p>
        )}

        {showManual && (
          <div className="space-y-3 rounded-2xl border border-border bg-surface p-4">
            <h2 className="font-semibold text-forest">
              Add email-originated request
            </h2>
            <p className="text-xs text-muted-foreground">
              Enters the same pending_review workflow as online submissions.
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["brandName", "Brand name"],
                  ["tagline", "Tagline"],
                  ["destinationUrl", "Website"],
                  ["email", "Contact email"],
                  ["logoPrivatePath", "Logo private path (optional)"],
                  ["notes", "Notes"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="grid gap-1 text-sm">
                  <span className="text-muted-foreground">{label}</span>
                  <input
                    className="min-h-10 rounded-md border border-border bg-background px-3"
                    value={manual[key]}
                    onChange={(e) =>
                      setManual((m) => ({ ...m, [key]: e.target.value }))
                    }
                  />
                </label>
              ))}
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Slot</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  className="min-h-10 rounded-md border border-border bg-background px-3"
                  value={manual.slotNumber}
                  onChange={(e) =>
                    setManual((m) => ({
                      ...m,
                      slotNumber: Number(e.target.value),
                    }))
                  }
                />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="text-muted-foreground">Currency region</span>
                <select
                  className="min-h-10 rounded-md border border-border bg-background px-3"
                  value={manual.country}
                  onChange={(e) =>
                    setManual((m) => ({
                      ...m,
                      country: e.target.value as "IN" | "OTHER",
                    }))
                  }
                >
                  <option value="OTHER">USD / international</option>
                  <option value="IN">INR / India</option>
                </select>
              </label>
            </div>
            <Button className="min-h-11" onClick={() => void createManual()}>
              Save to New requests
            </Button>
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-b border-border pb-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                "rounded-md px-3 py-2 text-sm",
                tab === t.id
                  ? "bg-forest text-ivory"
                  : "bg-surface text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label} ({counts[t.id] || 0})
            </button>
          ))}
        </div>

        <div className="space-y-4">
          {filtered.map((app) => {
            const logo =
              app.logo_preview_url ||
              app.logo_public_url ||
              "/placeholder-logo.png";
            const editing = editId === app.id;
            return (
              <div
                key={app.id}
                id={`app-${app.id}`}
                className="rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold text-forest">
                      Slot {String(app.slot_number).padStart(2, "0")} ·{" "}
                      {app.brand_name}
                    </p>
                    <p className="text-sm text-muted-foreground">{app.tagline}</p>
                    <p className="text-xs">
                      {app.contact_email} · channel:{" "}
                      {app.submission_channel || "online"} ·{" "}
                      {new Date(app.created_at).toLocaleString()}
                    </p>
                    <a
                      className="text-xs underline"
                      href={app.destination_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {app.destination_url}
                    </a>
                    <p className="text-xs text-muted-foreground">
                      First: {formatMoney(app.intro_amount_minor, app.currency)} ·
                      Renewal:{" "}
                      {formatMoney(app.recurring_amount_minor, app.currency)}
                      /mo
                      {app.payment_deadline
                        ? ` · pay by ${new Date(app.payment_deadline).toLocaleString()}`
                        : ""}
                    </p>
                    {app.additional_notes && (
                      <p className="mt-2 text-sm">{app.additional_notes}</p>
                    )}
                    {app.requested_changes && (
                      <p className="mt-2 text-sm text-amber-800">
                        Changes asked: {app.requested_changes}
                      </p>
                    )}
                    {app.rejection_reason && (
                      <p className="mt-2 text-sm text-destructive">
                        {app.rejection_reason}
                      </p>
                    )}
                  </div>
                  <div className="space-y-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Desktop
                    </p>
                    <SponsorCard
                      preview
                      variant="desktop"
                      sponsor={{
                        id: app.id,
                        slotNumber: app.slot_number,
                        brandName: app.brand_name,
                        tagline: app.tagline,
                        logoUrl: logo,
                      }}
                    />
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Mobile
                    </p>
                    <SponsorCard
                      preview
                      variant="mobile"
                      sponsor={{
                        id: app.id,
                        slotNumber: app.slot_number,
                        brandName: app.brand_name,
                        tagline: app.tagline,
                        logoUrl: logo,
                      }}
                    />
                  </div>
                </div>

                {editing && (
                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        ["brandName", "Brand"],
                        ["tagline", "Tagline"],
                        ["destinationUrl", "Website"],
                        ["email", "Email"],
                        ["notes", "Notes"],
                      ] as const
                    ).map(([key, label]) => (
                      <label key={key} className="grid gap-1 text-sm">
                        <span className="text-muted-foreground">{label}</span>
                        <input
                          className="min-h-10 rounded-md border border-border bg-background px-3"
                          value={editDraft[key]}
                          onChange={(e) =>
                            setEditDraft((d) => ({
                              ...d,
                              [key]: e.target.value,
                            }))
                          }
                        />
                      </label>
                    ))}
                    <label className="grid gap-1 text-sm">
                      <span className="text-muted-foreground">Slot</span>
                      <input
                        type="number"
                        min={1}
                        max={12}
                        className="min-h-10 rounded-md border border-border bg-background px-3"
                        value={editDraft.slotNumber}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            slotNumber: Number(e.target.value),
                          }))
                        }
                      />
                    </label>
                    <div className="flex flex-wrap gap-2 sm:col-span-2">
                      <Button
                        className="min-h-11"
                        onClick={() =>
                          void act(app.id, "edit", {
                            brandName: editDraft.brandName,
                            tagline: editDraft.tagline,
                            destinationUrl: editDraft.destinationUrl,
                            email: editDraft.email,
                            notes: editDraft.notes,
                            slotNumber: editDraft.slotNumber,
                          })
                        }
                      >
                        Save edits
                      </Button>
                      <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => setEditId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  {["pending_review", "changes_requested"].includes(
                    app.application_status
                  ) && (
                    <>
                      <Button
                        className="min-h-11"
                        onClick={() => void act(app.id, "approve")}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => {
                          setEditId(app.id);
                          setEditDraft({
                            brandName: app.brand_name,
                            tagline: app.tagline,
                            destinationUrl: app.destination_url,
                            email: app.contact_email,
                            slotNumber: app.slot_number,
                            notes: app.additional_notes || "",
                          });
                        }}
                      >
                        Edit before approval
                      </Button>
                      <input
                        className="min-h-11 min-w-[14rem] flex-1 rounded-md border border-border bg-background px-3 text-sm"
                        placeholder="Change instructions / rejection reason"
                        value={reason[app.id] || ""}
                        onChange={(e) =>
                          setReason((r) => ({ ...r, [app.id]: e.target.value }))
                        }
                      />
                      <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => void act(app.id, "request_changes")}
                      >
                        Request changes
                      </Button>
                      <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => void act(app.id, "reject")}
                      >
                        Reject
                      </Button>
                    </>
                  )}
                  {app.application_status === "active" && (
                    <Button
                      variant="outline"
                      className="min-h-11"
                      onClick={() => void act(app.id, "pause")}
                    >
                      Pause active sponsor
                    </Button>
                  )}
                  {app.application_status === "paused" && (
                    <Button
                      className="min-h-11"
                      onClick={() => void act(app.id, "resume")}
                    >
                      Resume
                    </Button>
                  )}
                  {app.application_status === "approved_payment_expired" && (
                    <Button
                      className="min-h-11"
                      onClick={() => void act(app.id, "reapprove")}
                    >
                      Return to New requests
                    </Button>
                  )}
                  {[
                    "approved_awaiting_payment",
                    "approved_payment_expired",
                  ].includes(app.application_status) && (
                    <>
                      <input
                        className="min-h-11 min-w-[14rem] flex-1 rounded-md border border-border bg-background px-3 text-sm"
                        placeholder="Rejection reason"
                        value={reason[app.id] || ""}
                        onChange={(e) =>
                          setReason((r) => ({ ...r, [app.id]: e.target.value }))
                        }
                      />
                      <Button
                        variant="outline"
                        className="min-h-11"
                        onClick={() => void act(app.id, "reject")}
                      >
                        Reject / release hold
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {!filtered.length && (
            <p className="text-sm text-muted-foreground">Nothing in this tab.</p>
          )}
        </div>
      </section>
    </div>
  );
}
