"use client";

import { useCallback, useEffect, useState } from "react";
import SiteHeader from "@/components/site/site-header";
import AdminNav from "@/components/admin/admin-nav";
import { Button } from "@/components/ui/button";

type ActivityPayload = {
  available?: boolean;
  mode?: "demo_preview" | "live_count";
  total?: number;
  authenticated?: number;
  anonymous?: number;
  definition?: string;
  updatedAt?: string;
  error?: string;
};

export default function AdminLiveActivityClient() {
  const [data, setData] = useState<ActivityPayload | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/activity", { cache: "no-store" });
      if (res.status === 403) {
        setError("Forbidden — sign in with an email in SPONSOR_ADMIN_EMAILS.");
        setData(null);
        return;
      }
      const json = (await res.json()) as ActivityPayload;
      setData(json);
      setError(json.error && !json.available ? json.error : "");
    } catch {
      setError("Failed to load live activity");
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 20_000);
    return () => clearInterval(id);
  }, [load]);

  const setMode = async (mode: "demo_preview" | "live_count") => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || "Failed to update mode");
      } else {
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="ff-section">
        <AdminNav />
        <p className="ff-kicker">Admin</p>
        <h1 className="text-3xl md:text-4xl">Live Activity</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Real server-side presence. The public homepage demo counter is separate
          unless you switch public mode to live count.
        </p>

        {error ? (
          <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Active visitors (5 min)
            </p>
            <p className="mt-2 text-4xl font-semibold tabular-nums text-forest">
              {data?.available ? data.total ?? "—" : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Authenticated
            </p>
            <p className="mt-2 text-4xl font-semibold tabular-nums text-forest">
              {data?.available ? data.authenticated ?? 0 : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Anonymous
            </p>
            <p className="mt-2 text-4xl font-semibold tabular-nums text-forest">
              {data?.available ? data.anonymous ?? 0 : "—"}
            </p>
          </div>
        </div>

        <p className="mt-4 text-sm text-muted-foreground">
          {data?.definition}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Last updated:{" "}
          {data?.updatedAt
            ? new Date(data.updatedAt).toLocaleString()
            : "—"}
        </p>

        <div className="mt-8 rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-forest">
            Public homepage display mode
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Current:{" "}
            <strong>{data?.mode || "demo_preview"}</strong>
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              disabled={saving || data?.mode === "demo_preview"}
              variant={data?.mode === "demo_preview" ? "default" : "outline"}
              className="min-h-11"
              onClick={() => void setMode("demo_preview")}
            >
              Demo preview (1–100)
            </Button>
            <Button
              disabled={saving || data?.mode === "live_count"}
              variant={data?.mode === "live_count" ? "default" : "outline"}
              className="min-h-11"
              onClick={() => void setMode("live_count")}
            >
              Live count
            </Button>
            <Button
              variant="ghost"
              className="min-h-11"
              onClick={() => void load()}
            >
              Refresh
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
