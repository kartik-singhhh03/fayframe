"use client";

import { useEffect, useState } from "react";
import axios from "axios";

type Checklist = {
  paymentsEnvironment: string;
  liveApiConfigurationPresent: boolean;
  merchantVerificationStatus: string;
  merchantLiveConfirmed: boolean;
  proMonthlyCatalogueStatus: string;
  proYearlyCatalogueStatus: string;
  sponsorshipCatalogueStatus: string;
  liveWebhookVerification: string;
  liveWebhookVerified: boolean;
  proCheckoutGate: boolean;
  sponsorshipCheckoutGate: boolean;
  proCheckoutAvailable: boolean;
  sponsorCheckoutAvailable: boolean;
  overallLiveEligible: boolean;
  proBlockReason: string | null;
  sponsorBlockReason: string | null;
};

type Payload = {
  ok: boolean;
  time: string;
  checklist: Checklist;
  notes: string[];
};

function Row({
  label,
  value,
  ok,
}: {
  label: string;
  value: string;
  ok?: boolean;
}) {
  const tone =
    ok === true
      ? "font-medium text-forest"
      : ok === false
        ? "font-medium text-destructive"
        : "font-medium text-foreground";
  return (
    <li className="flex items-start justify-between gap-4 border-b border-border/60 py-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className={tone}>{value}</span>
    </li>
  );
}

export default function AdminBillingReadinessClient() {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    axios
      .get<Payload>("/api/admin/billing-readiness")
      .then((res) => setData(res.data))
      .catch((err) => {
        const msg =
          axios.isAxiosError(err) && err.response?.status === 401
            ? "Sign in with an admin account to view this checklist."
            : "Could not load billing readiness.";
        setError(msg);
      });
  }, []);

  if (error) {
    return (
      <p className="mt-8 rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">
        {error}
      </p>
    );
  }

  if (!data) {
    return (
      <p className="mt-8 text-sm text-muted-foreground">Loading checklist…</p>
    );
  }

  const c = data.checklist;

  return (
    <div className="mt-8 space-y-6">
      <div className="rounded-2xl border border-border bg-surface p-5">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          Snapshot · {new Date(data.time).toLocaleString()}
        </p>
        <p className="mt-2 text-sm">
          Payments environment:{" "}
          <span className="font-medium text-forest">{c.paymentsEnvironment}</span>
        </p>
        <ul className="mt-4">
          <Row
            label="Live API configuration present"
            value={c.liveApiConfigurationPresent ? "yes" : "no"}
            ok={c.liveApiConfigurationPresent}
          />
          <Row
            label="Merchant verification status"
            value={c.merchantVerificationStatus}
            ok={
              c.merchantVerificationStatus === "operator_confirmed" ||
              c.merchantVerificationStatus === "not_applicable_test_mode"
            }
          />
          <Row
            label="Pro Monthly catalogue status"
            value={c.proMonthlyCatalogueStatus}
            ok={
              c.proMonthlyCatalogueStatus === "operator_verified" ||
              c.proMonthlyCatalogueStatus === "not_applicable_test_mode"
            }
          />
          <Row
            label="Pro Annual catalogue status"
            value={c.proYearlyCatalogueStatus}
            ok={
              c.proYearlyCatalogueStatus === "operator_verified" ||
              c.proYearlyCatalogueStatus === "not_applicable_test_mode"
            }
          />
          <Row
            label="Sponsorship catalogue status"
            value={c.sponsorshipCatalogueStatus}
            ok={
              c.sponsorshipCatalogueStatus === "operator_verified" ||
              c.sponsorshipCatalogueStatus === "not_applicable_test_mode"
            }
          />
          <Row
            label="Live webhook verification"
            value={c.liveWebhookVerification}
            ok={
              c.liveWebhookVerification === "operator_verified" ||
              c.liveWebhookVerification === "not_applicable_test_mode"
            }
          />
          <Row
            label="Pro checkout gate"
            value={c.proCheckoutGate ? "enabled" : "disabled"}
            ok={c.proCheckoutGate}
          />
          <Row
            label="Sponsorship checkout gate"
            value={c.sponsorshipCheckoutGate ? "enabled" : "disabled"}
            ok={c.sponsorshipCheckoutGate}
          />
          <Row
            label="Pro checkout available (customers)"
            value={c.proCheckoutAvailable ? "yes" : "no"}
            ok={c.proCheckoutAvailable}
          />
          <Row
            label="Sponsorship checkout available"
            value={c.sponsorCheckoutAvailable ? "yes" : "no"}
            ok={c.sponsorCheckoutAvailable}
          />
          <Row
            label="Overall Live eligibility"
            value={c.overallLiveEligible ? "eligible" : "not eligible"}
            ok={c.overallLiveEligible}
          />
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">
          Pro block reason:{" "}
          <code className="text-foreground">{c.proBlockReason ?? "none"}</code>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Sponsor block reason:{" "}
          <code className="text-foreground">
            {c.sponsorBlockReason ?? "none"}
          </code>
        </p>
      </div>

      <ul className="space-y-2 text-sm text-muted-foreground">
        {data.notes.map((note) => (
          <li key={note}>• {note}</li>
        ))}
      </ul>
    </div>
  );
}
