"use client";

import { useEffect, useState } from "react";

export type ProCheckoutAvailability = {
  /** Fail-closed until health confirms true. */
  available: boolean;
  loading: boolean;
  paymentsEnvironment: "live_mode" | "test_mode" | "unknown";
  liveProCheckout: boolean;
};

/**
 * Shared Pro checkout readiness for all purchase CTAs.
 * Source of truth: GET /api/health → checks.proCheckoutAvailable
 */
export function useProCheckoutAvailable(): ProCheckoutAvailability {
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [paymentsEnvironment, setPaymentsEnvironment] = useState<
    ProCheckoutAvailability["paymentsEnvironment"]
  >("unknown");
  const [liveProCheckout, setLiveProCheckout] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setAvailable(data?.checks?.proCheckoutAvailable === true);
        setLiveProCheckout(data?.checks?.liveProCheckout === true);
        const env = data?.checks?.paymentsEnvironment;
        if (env === "live_mode" || env === "test_mode") {
          setPaymentsEnvironment(env);
        }
      })
      .catch(() => {
        if (!cancelled) setAvailable(false);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { available, loading, paymentsEnvironment, liveProCheckout };
}
