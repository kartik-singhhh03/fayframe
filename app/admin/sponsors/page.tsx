"use client";

import { useCallback, useEffect, useState } from "react";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import SponsorCard from "@/components/sponsors/sponsor-card";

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
  rejection_reason: string | null;
  additional_notes: string | null;
  created_at: string;
};

export default function AdminSponsorsPage() {
  const [apps, setApps] = useState<AppRow[]>([]);
  const [slots, setSlots] = useState<unknown[]>([]);
  const [error, setError] = useState("");
  const [reason, setReason] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError("");
    const res = await fetch("/api/sponsors/admin");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Forbidden — set SPONSOR_ADMIN_EMAILS");
      return;
    }
    setApps(data.applications || []);
    setSlots(data.slots || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (applicationId: string, action: string) => {
    const res = await fetch("/api/sponsors/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        applicationId,
        action,
        reason: reason[applicationId] || "",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Action failed");
      return;
    }
    await load();
  };

  const pending = apps.filter((a) => a.application_status === "pending_review");
  const active = apps.filter((a) => a.application_status === "active");

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section space-y-8">
        <div>
          <p className="ff-kicker">Admin</p>
          <h1 className="text-3xl md:text-5xl">Sponsorships</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Server allowlist via SPONSOR_ADMIN_EMAILS · {slots.length} slots loaded
          </p>
        </div>
        {error && (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <div>
          <h2 className="text-xl font-semibold text-forest">
            Pending review ({pending.length})
          </h2>
          <div className="mt-4 space-y-4">
            {pending.map((app) => (
              <div
                key={app.id}
                className="rounded-2xl border border-border bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-semibold text-forest">
                      Slot {String(app.slot_number).padStart(2, "0")} · {app.brand_name}
                    </p>
                    <p className="text-sm text-muted-foreground">{app.tagline}</p>
                    <p className="mt-1 text-xs">{app.contact_email}</p>
                    <a
                      className="text-xs underline"
                      href={app.destination_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {app.destination_url}
                    </a>
                    {app.additional_notes && (
                      <p className="mt-2 text-sm">{app.additional_notes}</p>
                    )}
                  </div>
                  {app.logo_public_url && (
                    <SponsorCard
                      preview
                      sponsor={{
                        id: app.id,
                        slotNumber: app.slot_number,
                        brandName: app.brand_name,
                        tagline: app.tagline,
                        logoUrl: app.logo_public_url,
                      }}
                    />
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button className="min-h-11" onClick={() => act(app.id, "approve")}>
                    Approve
                  </Button>
                  <input
                    className="min-h-11 min-w-[12rem] flex-1 rounded-md border border-border bg-background px-3 text-sm"
                    placeholder="Rejection reason"
                    value={reason[app.id] || ""}
                    onChange={(e) =>
                      setReason((r) => ({ ...r, [app.id]: e.target.value }))
                    }
                  />
                  <Button
                    variant="outline"
                    className="min-h-11"
                    onClick={() => act(app.id, "reject")}
                  >
                    Reject + refund
                  </Button>
                </div>
              </div>
            ))}
            {!pending.length && (
              <p className="text-sm text-muted-foreground">No pending applications.</p>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-semibold text-forest">
            Active ({active.length})
          </h2>
          <div className="mt-4 space-y-3">
            {active.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-4 py-3"
              >
                <p className="text-sm">
                  {String(app.slot_number).padStart(2, "0")} · {app.brand_name}
                </p>
                <Button
                  variant="outline"
                  className="min-h-10"
                  onClick={() => act(app.id, "pause")}
                >
                  Pause
                </Button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
