"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import Authenticate from "@/components/authenticate";
import AccountDashboard from "@/components/account/account-dashboard";
import { useUser } from "@/hooks/useUser";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/account";
  return raw;
}

function AccountPageInner() {
  const { user, isLoading } = useUser();
  const searchParams = useSearchParams();
  const redirectTo = useMemo(
    () => safeNextPath(searchParams.get("next")),
    [searchParams]
  );

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <section className="ff-section max-w-4xl">
          <p className="text-sm text-muted-foreground">Checking session…</p>
        </section>
        <SiteFooter />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen">
        <SiteHeader />
        <section className="ff-section max-w-lg">
          <p className="ff-kicker">Account</p>
          <h1 className="text-4xl leading-[1.12] text-forest">
            Sign in to continue
          </h1>
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Use Google to open your Fayframe profile, plan, and billing. Free
            creative tools still work without an account from the editors.
          </p>
          <div className="mt-8">
            <Authenticate redirectTo={redirectTo} embedded />
          </div>
        </section>
        <SiteFooter />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf9f5]">
      <SiteHeader />
      <section className="ff-section max-w-4xl">
        <p className="ff-kicker">Account</p>
        <h1 className="text-4xl md:text-5xl text-forest">
          Your Fayframe account
        </h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Manage your profile, Fayframe Pro subscription, and privacy settings.
          Sponsorship applications stay separate from Pro.
        </p>
        <div className="mt-10">
          <AccountDashboard />
        </div>
      </section>
      <SiteFooter />
    </div>
  );
}

/**
 * Real Google/Supabase accounts only.
 * Local editor mode must not invent a fake customer identity.
 */
export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <SiteHeader />
          <section className="ff-section max-w-4xl">
            <p className="text-sm text-muted-foreground">Checking session…</p>
          </section>
          <SiteFooter />
        </div>
      }
    >
      <AccountPageInner />
    </Suspense>
  );
}
