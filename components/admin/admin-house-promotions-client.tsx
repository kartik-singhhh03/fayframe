"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import SiteHeader from "@/components/site/site-header";
import AdminNav from "@/components/admin/admin-nav";
import { Button } from "@/components/ui/button";
import SponsorCard from "@/components/sponsors/sponsor-card";
import { useToast } from "@/hooks/use-toast";
import type {
  HousePromotionRow,
  HousePromotionStatus,
} from "@/lib/house-promotions/types";

type Counts = {
  total: number;
  draft: number;
  scheduled: number;
  active: number;
  paused: number;
  archived: number;
};

const emptyForm = {
  brandName: "",
  tagline: "",
  destinationUrl: "https://",
  logoAlt: "",
  description: "",
  status: "draft",
  preferredSlotNumber: "",
  sortOrder: "100",
  startsAt: "",
  endsAt: "",
  internalNotes: "",
  logoPath: "",
  logoPublicUrl: "",
};

function RowActions({
  row,
  busy,
  onAct,
  onEdit,
}: {
  row: HousePromotionRow;
  busy: boolean;
  onAct: (action: string, id: string) => void;
  onEdit: (row: HousePromotionRow) => void;
}) {
  const status = row.status as HousePromotionStatus;
  const btn = "min-h-10";

  if (status === "archived") {
    return (
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="outline"
          className={btn}
          disabled={busy}
          onClick={() => onAct("restore", row.id)}
        >
          Restore
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={`${btn} text-destructive`}
          disabled={busy}
          onClick={() => onAct("delete", row.id)}
        >
          Delete
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        variant="outline"
        className={btn}
        onClick={() => onEdit(row)}
      >
        Edit
      </Button>
      <Button
        size="sm"
        variant="outline"
        className={btn}
        onClick={() => onEdit(row)}
      >
        Preview
      </Button>

      {status === "draft" ? (
        <Button
          size="sm"
          className={btn}
          disabled={busy}
          onClick={() => onAct("activate", row.id)}
        >
          Activate
        </Button>
      ) : null}

      {status === "scheduled" ? (
        <Button
          size="sm"
          variant="outline"
          className={btn}
          disabled={busy}
          onClick={() => onAct("pause", row.id)}
        >
          Cancel schedule
        </Button>
      ) : null}

      {status === "active" ? (
        <Button size="sm" variant="secondary" className={btn} disabled>
          Active
        </Button>
      ) : null}

      {status === "paused" ? (
        <Button
          size="sm"
          className={btn}
          disabled={busy}
          onClick={() => onAct("resume", row.id)}
        >
          Resume
        </Button>
      ) : null}

      {status === "active" || status === "scheduled" ? (
        <Button
          size="sm"
          variant="outline"
          className={btn}
          disabled={busy}
          onClick={() => onAct("pause", row.id)}
        >
          Pause
        </Button>
      ) : null}

      <Button
        size="sm"
        variant="outline"
        className={btn}
        disabled={busy}
        onClick={() => onAct("archive", row.id)}
      >
        Archive
      </Button>

      {status === "draft" || status === "paused" ? (
        <Button
          size="sm"
          variant="ghost"
          className={`${btn} text-destructive`}
          disabled={busy}
          onClick={() => onAct("delete", row.id)}
        >
          Delete
        </Button>
      ) : null}
    </div>
  );
}

export default function AdminHousePromotionsClient() {
  const { toast } = useToast();
  const [rows, setRows] = useState<HousePromotionRow[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState<string>("all");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/house-promotions", { cache: "no-store" });
    if (res.status === 403) {
      setError("Forbidden — sign in with an email in SPONSOR_ADMIN_EMAILS.");
      return;
    }
    const json = await res.json();
    if (!res.ok) {
      setError(json.error || "Failed to load");
      return;
    }
    setRows(json.promotions || []);
    setCounts(json.counts || null);
    setError("");
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (filter === "all") return rows;
    return rows.filter((r) => r.status === filter);
  }, [rows, filter]);

  const resetForm = () => {
    setForm(emptyForm);
    setEditId(null);
  };

  const openCreate = () => {
    resetForm();
    setShowForm(true);
  };

  const openEdit = (row: HousePromotionRow) => {
    setEditId(row.id);
    setForm({
      brandName: row.brand_name,
      tagline: row.tagline,
      destinationUrl: row.destination_url,
      logoAlt: row.logo_alt || "",
      description: row.description || "",
      status: row.status,
      preferredSlotNumber:
        row.preferred_slot_number != null ? String(row.preferred_slot_number) : "",
      sortOrder: String(row.sort_order),
      startsAt: row.starts_at ? row.starts_at.slice(0, 16) : "",
      endsAt: row.ends_at ? row.ends_at.slice(0, 16) : "",
      internalNotes: row.internal_notes || "",
      logoPath: row.logo_path,
      logoPublicUrl: row.logo_public_url,
    });
    setShowForm(true);
  };

  const uploadLogo = async (file: File) => {
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/admin/house-promotions/logo", {
      method: "POST",
      body,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Upload failed");
    setForm((f) => ({
      ...f,
      logoPath: json.logoPath,
      logoPublicUrl: json.logoPublicUrl,
    }));
  };

  const save = async () => {
    setBusy(true);
    setMessage("");
    try {
      const payload = {
        action: editId ? "update" : "create",
        id: editId || undefined,
        brandName: form.brandName,
        tagline: form.tagline,
        destinationUrl: form.destinationUrl,
        logoPath: form.logoPath,
        logoPublicUrl: form.logoPublicUrl,
        logoAlt: form.logoAlt,
        description: form.description,
        status: form.status,
        preferredSlotNumber: form.preferredSlotNumber
          ? Number(form.preferredSlotNumber)
          : null,
        sortOrder: Number(form.sortOrder) || 100,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
        internalNotes: form.internalNotes,
      };
      const res = await fetch("/api/admin/house-promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Save failed");
      const okMsg =
        json.message || "HOUSE PROMOTION — NO BILLING · saved";
      setMessage(okMsg);
      setError("");
      toast({
        title: "Saved",
        description: okMsg,
      });
      setShowForm(false);
      resetForm();
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Save failed";
      setError(msg);
      toast({
        title: "Save failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const act = async (action: string, id: string) => {
    if (action === "delete") {
      if (!window.confirm("Permanently delete this house promotion?")) return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await fetch("/api/admin/house-promotions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");
      const okMsg =
        json.message ||
        `Action ${action} confirmed — HOUSE PROMOTION, NO BILLING`;
      setMessage(okMsg);
      toast({
        title:
          action === "activate" || action === "resume"
            ? "Activated"
            : action === "pause"
              ? "Paused"
              : action === "archive"
                ? "Archived"
                : "Updated",
        description: okMsg,
      });
      await load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Action failed";
      setError(msg);
      toast({
        title: "Action failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="ff-section">
        <AdminNav />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="ff-kicker">Admin</p>
            <h1 className="text-3xl md:text-4xl">House Promotions</h1>
            <p className="mt-2 text-sm font-medium text-forest">
              HOUSE PROMOTION — NO BILLING
            </p>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Internal Fayframe placements. Never creates Dodo checkouts,
              subscriptions, or paid sponsorship records.
            </p>
          </div>
          <Button className="min-h-11" onClick={openCreate}>
            + Add Promotion
          </Button>
        </div>

        {counts ? (
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
            {(
              [
                ["Total", counts.total],
                ["Active", counts.active],
                ["Draft", counts.draft],
                ["Scheduled", counts.scheduled],
                ["Paused", counts.paused],
                ["Archived", counts.archived],
              ] as const
            ).map(([label, n]) => (
              <div
                key={label}
                className="rounded-xl border border-border bg-surface px-3 py-3"
              >
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {label}
                </p>
                <p className="text-xl font-semibold tabular-nums text-forest">{n}</p>
              </div>
            ))}
          </div>
        ) : null}

        {error ? (
          <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {message ? (
          <p className="mt-4 rounded-xl border border-border bg-surface-sage px-4 py-3 text-sm text-forest">
            {message}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap gap-2">
          {["all", "draft", "scheduled", "active", "paused", "archived"].map(
            (f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1.5 text-sm ${
                  filter === f
                    ? "bg-forest text-white"
                    : "bg-surface text-forest"
                }`}
              >
                {f}
              </button>
            )
          )}
        </div>

        {showForm ? (
          <div className="mt-6 grid gap-6 rounded-2xl border border-border bg-surface p-5 md:grid-cols-[1.2fr_0.8fr]">
            <div className="space-y-3">
              <h2 className="text-lg font-semibold">
                {editId ? "Edit promotion" : "Create promotion"}
              </h2>
              {(
                [
                  ["brandName", "Brand / product name"],
                  ["tagline", "Tagline"],
                  ["destinationUrl", "Destination URL (https)"],
                  ["logoAlt", "Logo alt text (optional)"],
                  ["description", "Description (optional)"],
                  ["internalNotes", "Internal notes (optional)"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="grid gap-1 text-sm">
                  <span>{label}</span>
                  <input
                    className="ff-form-control"
                    value={form[key]}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, [key]: e.target.value }))
                    }
                  />
                </label>
              ))}
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-sm">
                  <span>Status</span>
                  <select
                    className="ff-form-control"
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value }))
                    }
                  >
                    {["draft", "scheduled", "active", "paused", "archived"].map(
                      (s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      )
                    )}
                  </select>
                </label>
                <label className="grid gap-1 text-sm">
                  <span>Preferred slot (1–12, optional)</span>
                  <input
                    className="ff-form-control"
                    value={form.preferredSlotNumber}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        preferredSlotNumber: e.target.value,
                      }))
                    }
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span>Sort order</span>
                  <input
                    className="ff-form-control"
                    value={form.sortOrder}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, sortOrder: e.target.value }))
                    }
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span>Logo file</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadLogo(file).catch((err) =>
                        setError(err instanceof Error ? err.message : "Upload failed")
                      );
                    }}
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span>Starts at (optional)</span>
                  <input
                    type="datetime-local"
                    className="ff-form-control"
                    value={form.startsAt}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, startsAt: e.target.value }))
                    }
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span>Ends at (optional)</span>
                  <input
                    type="datetime-local"
                    className="ff-form-control"
                    value={form.endsAt}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, endsAt: e.target.value }))
                    }
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button className="min-h-11" disabled={busy} onClick={() => void save()}>
                  Save
                </Button>
                <Button
                  variant="outline"
                  className="min-h-11"
                  onClick={() => {
                    setShowForm(false);
                    resetForm();
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm text-muted-foreground">Preview</p>
              <SponsorCard
                preview
                sponsor={{
                  id: "preview",
                  slotNumber: Number(form.preferredSlotNumber) || 1,
                  brandName: form.brandName || "Your brand",
                  tagline: form.tagline || "Your tagline",
                  logoUrl: form.logoPublicUrl || "/placeholder-logo.png",
                  logoAlt: form.logoAlt,
                  source: "house",
                }}
              />
            </div>
          </div>
        ) : null}

        <div className="mt-8 space-y-3">
          {filtered.map((row) => (
            <div
              key={row.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 md:flex-row md:items-center"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={row.logo_public_url}
                alt=""
                className="h-14 w-14 rounded-lg object-contain"
              />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-forest">{row.brand_name}</p>
                <p className="text-sm text-muted-foreground">{row.tagline}</p>
                <p className="mt-1 text-[11px] uppercase tracking-wider text-sage-dark">
                  {row.status} · HOUSE PROMOTION · slot{" "}
                  {row.preferred_slot_number ?? "auto"} · order {row.sort_order}
                </p>
              </div>
              <RowActions
                row={row}
                busy={busy}
                onAct={(action, id) => void act(action, id)}
                onEdit={openEdit}
              />
            </div>
          ))}
          {!filtered.length ? (
            <p className="text-sm text-muted-foreground">No house promotions yet.</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
