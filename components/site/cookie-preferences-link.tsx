"use client";

import { useConsentOptional } from "@/components/analytics/consent-provider";
import { canLoadGa } from "@/lib/analytics/config";

export default function CookiePreferencesLink() {
  const consent = useConsentOptional();
  if (!canLoadGa() || !consent) return null;
  return (
    <button
      type="button"
      className="text-left underline-offset-4 hover:text-foreground hover:underline"
      onClick={consent.openPreferences}
    >
      Cookie preferences
    </button>
  );
}
