"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import axios from "axios";
import { useRouter } from "next/navigation";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  FAYFRAME_PLANS,
  FREE_PLAN_FEATURES,
  resolveDisplayPrice,
  type BillingCountry,
} from "@/lib/billing/plans";
import {
  initialsFromName,
  planLabel,
  statusLabel,
  type AccountProfile,
} from "@/lib/account/profile";
import { profileIsPro } from "@/lib/billing/features";

type MeResponse = {
  user: { id: string; email: string | null; provider: string };
  profile: AccountProfile;
  liveCheckoutEnabled: boolean;
  proCheckoutAvailable?: boolean;
  environment: string;
};

function formatDate(value?: string | null) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function AccountDashboard() {
  const supabase = useSupabaseClient();
  const router = useRouter();
  const { toast } = useToast();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">(
    "loading"
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [country, setCountry] = useState<BillingCountry>("OTHER");

  const refresh = useCallback(async () => {
    setLoadState("loading");
    setLoadError(null);
    try {
      const { data } = await axios.get<MeResponse>("/api/account/me");
      setMe(data);
      setNameDraft(data.profile.full_name || "");
      setLoadState("ready");
    } catch (error) {
      setMe(null);
      setLoadState("error");
      setLoadError(
        axios.isAxiosError(error)
          ? error.response?.data?.error || error.message
          : "Profile could not be loaded"
      );
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    fetch("/api/geo")
      .then((r) => r.json())
      .then((d) => {
        if (d?.country === "IN" || d?.country === "US") setCountry(d.country);
        else setCountry("OTHER");
      })
      .catch(() => setCountry("OTHER"));
  }, []);

  const monthly = useMemo(
    () => FAYFRAME_PLANS.find((p) => p.key === "pro_monthly")!,
    []
  );
  const yearly = useMemo(
    () => FAYFRAME_PLANS.find((p) => p.key === "pro_yearly")!,
    []
  );
  const monthlyPrice = resolveDisplayPrice(monthly, country);
  const yearlyPrice = resolveDisplayPrice(yearly, country);

  const profile = me?.profile;
  const isPro = profile ? profileIsPro(profile) : false;
  const displayName = profile?.full_name || "Creator";
  const email = me?.user.email || profile?.email || null;
  const initials = initialsFromName(displayName);

  const saveName = async () => {
    setSavingName(true);
    try {
      const { data } = await axios.patch("/api/account/profile", {
        full_name: nameDraft.trim(),
      });
      if (data?.profile) {
        setMe((prev) => (prev ? { ...prev, profile: data.profile } : prev));
        toast({ title: "Profile updated" });
      }
    } catch (error) {
      toast({
        title: "Could not save name",
        description: axios.isAxiosError(error)
          ? error.response?.data?.error || error.message
          : "Try again",
        variant: "destructive",
      });
    } finally {
      setSavingName(false);
    }
  };

  const openPortal = async () => {
    setPortalLoading(true);
    try {
      const { data } = await axios.get("/api/billing/portal");
      if (data?.portal_url) {
        window.location.href = data.portal_url;
        return;
      }
      throw new Error(data?.error || "Portal unavailable");
    } catch (error) {
      toast({
        title: "Could not open billing portal",
        description: axios.isAxiosError(error)
          ? error.response?.data?.error || error.message
          : "Try again later",
        variant: "destructive",
      });
    } finally {
      setPortalLoading(false);
    }
  };

  const signOut = async () => {
    setSigningOut(true);
    const { track } = await import("@/lib/analytics/track");
    const { AnalyticsEvents } = await import("@/lib/analytics/events");
    track(AnalyticsEvents.logout, { method: "google" });
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const deleteAccount = async () => {
    setDeleting(true);
    try {
      await axios.post("/api/account/delete", { confirm: "DELETE" });
      await supabase.auth.signOut();
      toast({ title: "Account deleted" });
      router.push("/");
    } catch (error) {
      toast({
        title: "Deletion blocked",
        description: axios.isAxiosError(error)
          ? error.response?.data?.error || error.message
          : "Try again",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  if (loadState === "loading") {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-sm text-muted-foreground">
        Loading your account…
      </div>
    );
  }

  if (loadState === "error" || !me || !profile) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
        <h2 className="text-lg font-semibold text-forest">
          Profile could not be loaded
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {loadError ||
            "We could not load your Fayframe profile. Sign in again or retry."}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button onClick={() => void refresh()}>Retry</Button>
          <Button asChild variant="outline">
            <Link href="/studio">Open studio</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="rounded-2xl border border-border bg-surface p-6 md:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-sage text-lg font-semibold text-forest">
            {profile.avatar_url ? (
              <Image
                src={profile.avatar_url}
                alt=""
                width={64}
                height={64}
                className="h-full w-full object-cover"
                unoptimized
              />
            ) : (
              initials
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-2xl font-semibold text-forest">
                {displayName}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isPro
                    ? "bg-forest text-[#faf9f5]"
                    : "bg-surface-sage text-forest"
                }`}
              >
                {planLabel(profile)}
              </span>
            </div>
            <p className="mt-1 truncate text-sm text-muted-foreground">
              {email || "Email unavailable"}
              {me.user.provider ? ` · Signed in with ${me.user.provider}` : ""}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile */}
        <section className="rounded-2xl border border-border bg-surface p-6">
          <p className="ff-kicker">Profile</p>
          <h3 className="mt-1 text-xl font-semibold text-forest">
            Your details
          </h3>
          <label className="mt-5 grid gap-1.5 text-sm">
            <span className="text-muted-foreground">Display name</span>
            <input
              className="min-h-11 rounded-xl border border-border bg-background px-3"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              maxLength={80}
            />
          </label>
          <p className="mt-3 text-sm text-muted-foreground">
            Email: <span className="text-foreground">{email || "—"}</span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Member since: {formatDate(profile.created_at)}
          </p>
          <Button
            className="mt-5 min-h-11"
            disabled={savingName || nameDraft.trim() === profile.full_name}
            onClick={() => void saveName()}
          >
            {savingName ? "Saving…" : "Save name"}
          </Button>
        </section>

        {/* Plan */}
        <section className="rounded-2xl border border-border bg-surface-sage p-6">
          <p className="ff-kicker">Current plan</p>
          <h3 className="mt-1 text-xl font-semibold text-forest">
            {isPro ? "Fayframe Pro" : "Fayframe Free"}
          </h3>
          <p className="mt-2 text-sm text-muted-foreground">
            Status:{" "}
            <span className="font-medium text-foreground">
              {statusLabel(profile)}
            </span>
          </p>
          {isPro ? (
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>
                Billing:{" "}
                {profile.billing_interval === "year"
                  ? "Yearly"
                  : profile.billing_interval === "month"
                    ? "Monthly"
                    : profile.billing_interval || "—"}
              </li>
              <li>Renews / period end: {formatDate(profile.current_period_end)}</li>
              <li>
                Cancel at period end:{" "}
                {profile.cancel_at_period_end ? "Yes" : "No"}
              </li>
            </ul>
          ) : (
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              {FREE_PLAN_FEATURES.slice(0, 4).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            {isPro ? (
              <Button
                className="min-h-11"
                variant="secondary"
                disabled={portalLoading || !profile.dodo_customer_id}
                onClick={() => void openPortal()}
              >
                {portalLoading ? "Opening…" : "Manage billing"}
              </Button>
            ) : (
              <Button asChild className="min-h-11">
                <Link href="/pricing">Explore Fayframe Pro</Link>
              </Button>
            )}
            <Button asChild variant="outline" className="min-h-11">
              <Link href="/studio">Open Text Behind</Link>
            </Button>
          </div>
          {!isPro && (
            <p className="mt-4 text-xs text-muted-foreground">
              Pro from {monthlyPrice.display}/month or {yearlyPrice.display}
              /year ({monthlyPrice.currency} catalogue).{" "}
              {me.proCheckoutAvailable === true
                ? "Checkout opens in a secure payment window."
                : "Pro checkout is temporarily unavailable while billing setup is being finalized. Free creative tools remain available."}
            </p>
          )}
        </section>
      </div>

      {/* Billing */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <p className="ff-kicker">Billing</p>
        <h3 className="mt-1 text-xl font-semibold text-forest">
          Subscription & payments
        </h3>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Fayframe Pro uses Dodo Payments only. Sponsorship purchases are
          separate and never unlock Pro.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button asChild variant="outline" className="min-h-11">
            <Link href="/pricing">View plans</Link>
          </Button>
          <Button
            className="min-h-11"
            variant="secondary"
            disabled={portalLoading || !profile.dodo_customer_id}
            onClick={() => void openPortal()}
          >
            {profile.dodo_customer_id
              ? portalLoading
                ? "Opening…"
                : "Open Dodo customer portal"
              : "Portal available after first Pro checkout"}
          </Button>
          <Button asChild variant="ghost" className="min-h-11">
            <Link href="/account/sponsorships">My sponsorships</Link>
          </Button>
        </div>
      </section>

      {/* Usage */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <p className="ff-kicker">Usage</p>
        <h3 className="mt-1 text-xl font-semibold text-forest">
          Creative tools
        </h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Core Text Behind Image and Remove Background stay free. We do not
          display fabricated generation counters.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Link
            href="/studio"
            className="rounded-xl border border-border bg-background px-4 py-4 text-sm font-medium text-forest transition hover:border-sage"
          >
            Open Text Behind Image →
          </Link>
          <Link
            href="/remove-background"
            className="rounded-xl border border-border bg-background px-4 py-4 text-sm font-medium text-forest transition hover:border-sage"
          >
            Open Remove Background →
          </Link>
        </div>
      </section>

      {/* Privacy / security */}
      <section className="rounded-2xl border border-border bg-surface p-6">
        <p className="ff-kicker">Security & privacy</p>
        <h3 className="mt-1 text-xl font-semibold text-forest">Session</h3>
        <p className="mt-2 text-sm text-muted-foreground">
          Subject separation runs on-device in your browser for the core cutout
          step. See{" "}
          <Link href="/privacy" className="underline">
            Privacy
          </Link>{" "}
          and{" "}
          <Link href="/terms" className="underline">
            Terms
          </Link>
          .
        </p>
        <Button
          className="mt-5 min-h-11"
          variant="outline"
          disabled={signingOut}
          onClick={() => void signOut()}
        >
          {signingOut ? "Signing out…" : "Sign out"}
        </Button>
      </section>

      {/* Danger zone */}
      <section className="rounded-2xl border border-destructive/25 bg-destructive/5 p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-destructive">
          Danger zone
        </p>
        <h3 className="mt-1 text-xl font-semibold text-forest">
          Delete account
        </h3>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Deletes your Fayframe profile and auth user. Cancel Pro in the Dodo
          portal first if you have an active subscription. Open sponsorship
          applications must be resolved before deletion.
        </p>
        <label className="mt-4 grid max-w-sm gap-1.5 text-sm">
          <span className="text-muted-foreground">Type DELETE to confirm</span>
          <input
            className="min-h-11 rounded-xl border border-border bg-background px-3"
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
          />
        </label>
        <Button
          className="mt-4 min-h-11"
          variant="destructive"
          disabled={deleting || deleteConfirm !== "DELETE"}
          onClick={() => void deleteAccount()}
        >
          {deleting ? "Deleting…" : "Delete my account"}
        </Button>
      </section>
    </div>
  );
}
