"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_CONSENT,
  readConsent,
  writeConsent,
  type ConsentCategories,
  type ConsentRecord,
} from "@/lib/analytics/consent";

type ConsentContextValue = {
  consent: ConsentRecord;
  openPreferences: () => void;
  closePreferences: () => void;
  preferencesOpen: boolean;
  acceptAll: () => void;
  rejectOptional: () => void;
  savePreferences: (categories: ConsentCategories) => void;
};

const ConsentContext = createContext<ConsentContextValue | null>(null);

export function ConsentProvider({ children }: { children: React.ReactNode }) {
  const [consent, setConsent] = useState<ConsentRecord>(DEFAULT_CONSENT);
  const [hydrated, setHydrated] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  useEffect(() => {
    // Restore saved preference immediately after mount (SSR stays denied/undecided).
    const stored = readConsent();
    setConsent(stored);
    setHydrated(true);
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<ConsentRecord>).detail;
      if (detail) setConsent(detail);
      else setConsent(readConsent());
    };
    window.addEventListener("ff-consent-changed", onChange as EventListener);
    return () =>
      window.removeEventListener("ff-consent-changed", onChange as EventListener);
  }, []);

  const acceptAll = useCallback(() => {
    // Banner "Accept all" grants analytics only. Advertising stays denied
    // unless the visitor opts in via Customize (AdSense remains gated off).
    setConsent(
      writeConsent({ analytics: true, advertising: false, decided: true })
    );
    setPreferencesOpen(false);
  }, []);

  const rejectOptional = useCallback(() => {
    setConsent(
      writeConsent({ analytics: false, advertising: false, decided: true })
    );
    setPreferencesOpen(false);
  }, []);

  const savePreferences = useCallback((categories: ConsentCategories) => {
    setConsent(
      writeConsent({
        analytics: categories.analytics,
        advertising: categories.advertising,
        decided: true,
      })
    );
    setPreferencesOpen(false);
  }, []);

  const value = useMemo(
    () => ({
      consent: hydrated ? consent : DEFAULT_CONSENT,
      openPreferences: () => setPreferencesOpen(true),
      closePreferences: () => setPreferencesOpen(false),
      preferencesOpen,
      acceptAll,
      rejectOptional,
      savePreferences,
    }),
    [
      hydrated,
      consent,
      preferencesOpen,
      acceptAll,
      rejectOptional,
      savePreferences,
    ]
  );

  return (
    <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>
  );
}

export function useConsent() {
  const ctx = useContext(ConsentContext);
  if (!ctx) {
    throw new Error("useConsent must be used within ConsentProvider");
  }
  return ctx;
}

/** Safe for footer/chrome that may render outside the shell in edge cases. */
export function useConsentOptional(): ConsentContextValue | null {
  return useContext(ConsentContext);
}
