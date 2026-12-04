"use client";

import { Suspense } from "react";
import { ConsentProvider } from "@/components/analytics/consent-provider";
import ConsentBanner from "@/components/analytics/consent-banner";
import GaRoot from "@/components/analytics/ga-root";

export default function AnalyticsShell({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ConsentProvider>
      {children}
      <ConsentBanner />
      <Suspense fallback={null}>
        <GaRoot />
      </Suspense>
    </ConsentProvider>
  );
}
