"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import SiteHeader from "@/components/site/site-header";
import AdminNav from "@/components/admin/admin-nav";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_SEASONAL_THEME,
  SEASONAL_THEME_LABELS,
  SEASONAL_THEMES,
  resolveActiveSeasonalTheme,
  type SeasonalThemeConfig,
  type SeasonalThemeId,
} from "@/lib/sponsors/seasonal-theme";

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(value: string): string | null {
  if (!value.trim()) return null;
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toISOString();
}

export default function AdminSeasonalClient() {
  const [config, setConfig] = useState<SeasonalThemeConfig>({
    ...DEFAULT_SEASONAL_THEME,
  });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/seasonal", { cache: "no-store" });
      if (res.status === 403) {
        setError("Forbidden — sign in with an email in SPONSOR_ADMIN_EMAILS.");
        return;
      }
      const json = await res.json();
      if (json.config) setConfig(json.config);
      setError("");
    } catch {
      setError("Failed to load seasonal settings");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const previewActive = useMemo(
    () => resolveActiveSeasonalTheme(config),
    [config]
  );

  const save = async () => {
    setSaving(true);
    setSaved("");
    try {
      const res = await fetch("/api/admin/seasonal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Save failed");
        return;
      }
      setConfig(json.config);
      setSaved("Saved. Decorations use the configured window only.");
      setError("");
    } catch {
      setError("Save failed");
    } finally {
      setSaving(false);
    }
  };

  const disableNow = async () => {
    setConfig((c) => ({ ...c, enabled: false, theme: "none" }));
    setSaving(true);
    try {
      const next = { ...config, enabled: false, theme: "none" as const };
      const res = await fetch("/api/admin/seasonal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: next }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Disable failed");
        return;
      }
      setConfig(json.config);
      setSaved("Seasonal decorations disabled immediately.");
      setError("");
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
        <h1 className="text-3xl md:text-4xl">Seasonal decorations</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Optional homepage sponsor-showcase accents. Default is off. Themes only
          appear inside the date window you set — Fayframe does not invent
          festival dates.
        </p>

        {error ? (
          <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {saved ? (
          <p className="mt-4 rounded-xl border border-border bg-surface-sage/50 px-4 py-3 text-sm text-forest">
            {saved}
          </p>
        ) : null}

        {loading ? (
          <p className="mt-8 text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="mt-8 max-w-xl space-y-5 rounded-2xl border border-border bg-surface p-6">
            <label className="block text-sm font-medium text-forest">
              Theme
              <select
                className="mt-1.5 min-h-11 w-full rounded-xl border border-border bg-background px-3"
                value={config.theme}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    theme: e.target.value as SeasonalThemeId,
                  }))
                }
              >
                {SEASONAL_THEMES.map((id) => (
                  <option key={id} value={id}>
                    {SEASONAL_THEME_LABELS[id]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-sm text-forest">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) =>
                  setConfig((c) => ({ ...c, enabled: e.target.checked }))
                }
              />
              Enable seasonal decorations
            </label>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-medium text-forest">
                Start (local)
                <input
                  type="datetime-local"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-border bg-background px-3"
                  value={toLocalInput(config.startsAt)}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      startsAt: fromLocalInput(e.target.value),
                    }))
                  }
                />
              </label>
              <label className="block text-sm font-medium text-forest">
                End (local)
                <input
                  type="datetime-local"
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-border bg-background px-3"
                  value={toLocalInput(config.endsAt)}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      endsAt: fromLocalInput(e.target.value),
                    }))
                  }
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-forest">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.showDesktop}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      showDesktop: e.target.checked,
                    }))
                  }
                />
                Desktop
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.showMobile}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      showMobile: e.target.checked,
                    }))
                  }
                />
                Mobile
              </label>
            </div>

            <p className="rounded-xl border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
              Preview active theme now:{" "}
              <strong className="text-forest">
                {SEASONAL_THEME_LABELS[previewActive]}
              </strong>
            </p>

            <div className="flex flex-wrap gap-3">
              <Button
                className="min-h-11"
                disabled={saving}
                onClick={() => void save()}
              >
                {saving ? "Saving…" : "Save preferences"}
              </Button>
              <Button
                className="min-h-11"
                variant="outline"
                disabled={saving}
                onClick={() => void disableNow()}
              >
                Disable immediately
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
