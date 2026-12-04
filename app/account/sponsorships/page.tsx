"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import SponsorCard from "@/components/sponsors/sponsor-card";

type Mine = {
  id: string;
  brand_name: string;
  tagline: string;
  slot_number: number;
  application_status: string;
  logo_public_url: string | null;
  rejection_reason: string | null;
  campaign_end: string | null;
};

export default function AccountSponsorshipsPage() {
  const [apps, setApps] = useState<Mine[]>([]);
  const [stats, setStats] = useState<
    Record<string, { impressions: number; clicks: number }>
  >({});
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/sponsors/mine")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Sign in required");
        setApps(d.applications || []);
        setStats(d.stats || {});
      })
      .catch((e) => setError(e.message));
  }, []);

  const openPortal = async (applicationId: string) => {
    const res = await fetch("/api/sponsors/portal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ applicationId }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Portal unavailable");
      return;
    }
    if (data.url) window.location.href = data.url;
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section max-w-3xl space-y-6">
        <div>
          <h1 className="text-3xl text-forest">Your sponsorships</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Metrics are aggregate page impressions and clicks — not unique reach.{" "}
            <Link href="/advertise" className="underline">
              Buy a frame
            </Link>
          </p>
        </div>
        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}
        {apps.map((app) => {
          const s = stats[app.id] || { impressions: 0, clicks: 0 };
          const ctr =
            s.impressions > 0
              ? `${((s.clicks / s.impressions) * 100).toFixed(2)}%`
              : "—";
          return (
            <div
              key={app.id}
              className="rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex flex-wrap gap-4">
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
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-forest">
                    Slot {String(app.slot_number).padStart(2, "0")} · {app.brand_name}
                  </p>
                  <p className="text-sm text-muted-foreground">{app.tagline}</p>
                  <p className="mt-2 text-sm">
                    Status:{" "}
                    <span className="font-medium">
                      {app.application_status.replace(/_/g, " ")}
                    </span>
                  </p>
                  {app.rejection_reason && (
                    <p className="mt-1 text-sm text-destructive">
                      {app.rejection_reason}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-muted-foreground">
                    Impressions {s.impressions} · Clicks {s.clicks} · Est. CTR {ctr}
                  </p>
                  {app.campaign_end && (
                    <p className="text-xs text-muted-foreground">
                      Paid through {new Date(app.campaign_end).toLocaleString()}
                    </p>
                  )}
                  <Button
                    className="mt-3 min-h-11"
                    variant="outline"
                    onClick={() => openPortal(app.id)}
                  >
                    Manage billing (Dodo portal)
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
        {!apps.length && !error && (
          <p className="text-sm text-muted-foreground">No sponsorships yet.</p>
        )}
      </section>
    </div>
  );
}
