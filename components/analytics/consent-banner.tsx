"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useConsent } from "@/components/analytics/consent-provider";
import { canLoadGa } from "@/lib/analytics/config";

export default function ConsentBanner() {
  const {
    consent,
    preferencesOpen,
    openPreferences,
    closePreferences,
    acceptAll,
    rejectOptional,
    savePreferences,
  } = useConsent();
  const [analyticsDraft, setAnalyticsDraft] = useState(false);
  const [advertisingDraft, setAdvertisingDraft] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (preferencesOpen) {
      setAnalyticsDraft(consent.analytics);
      setAdvertisingDraft(consent.advertising);
    }
  }, [preferencesOpen, consent.analytics, consent.advertising]);

  if (!mounted || !canLoadGa()) return null;

  const showBanner = !consent.decided && !preferencesOpen;
  const showPanel = preferencesOpen;

  if (!showBanner && !showPanel) return null;

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-[70] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:p-5"
      role="region"
      aria-label="Privacy preferences"
    >
      <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-background/95 p-4 shadow-2xl backdrop-blur md:p-5">
        {showBanner && (
          <>
            <h2 className="text-lg font-semibold text-forest">
              Your privacy matters
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Fayframe uses essential storage to operate. With your permission,
              Google Analytics helps us understand how people use our creative
              tools and improve your experience. &quot;Accept all&quot; enables
              analytics only — advertising storage stays off unless you opt in
              under Customize. Free tools work without analytics. See our{" "}
              <Link href="/privacy" className="underline underline-offset-2">
                Privacy Policy
              </Link>
              .
            </p>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <Button className="min-h-11" onClick={acceptAll}>
                Accept all
              </Button>
              <Button
                className="min-h-11"
                variant="outline"
                onClick={rejectOptional}
              >
                Reject optional
              </Button>
              <Button
                className="min-h-11"
                variant="ghost"
                onClick={openPreferences}
              >
                Customize preferences
              </Button>
            </div>
          </>
        )}

        {showPanel && (
          <>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-semibold text-forest">
                Cookie preferences
              </h2>
              <Button
                type="button"
                variant="ghost"
                className="min-h-10"
                onClick={closePreferences}
              >
                Close
              </Button>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              Essential storage stays on for security and core product
              functions. Optional categories are off by default.
            </p>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="rounded-xl border border-border bg-surface p-3">
                <p className="font-medium text-forest">Essential</p>
                <p className="mt-1 text-muted-foreground">
                  Always on — authentication session, security, billing
                  integrity.
                </p>
              </li>
              <li className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface p-3">
                <div>
                  <p className="font-medium text-forest">Analytics</p>
                  <p className="mt-1 text-muted-foreground">
                    Google Analytics page views and product usage (no emails,
                    images, or design content).
                  </p>
                </div>
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 accent-[var(--forest)]"
                  checked={analyticsDraft}
                  onChange={(e) => setAnalyticsDraft(e.target.checked)}
                  aria-label="Allow analytics"
                />
              </li>
              <li className="flex items-start justify-between gap-3 rounded-xl border border-border bg-surface p-3">
                <div>
                  <p className="font-medium text-forest">
                    Advertising / Marketing
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Separate from Analytics. AdSense remains disabled on
                    Fayframe until separately approved.
                  </p>
                </div>
                <input
                  type="checkbox"
                  className="mt-1 h-5 w-5 accent-[var(--forest)]"
                  checked={advertisingDraft}
                  onChange={(e) => setAdvertisingDraft(e.target.checked)}
                  aria-label="Allow advertising storage"
                />
              </li>
            </ul>
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                className="min-h-11"
                onClick={() =>
                  savePreferences({
                    analytics: analyticsDraft,
                    advertising: advertisingDraft,
                  })
                }
              >
                Save preferences
              </Button>
              <Button
                className="min-h-11"
                variant="outline"
                onClick={rejectOptional}
              >
                Reject optional
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
