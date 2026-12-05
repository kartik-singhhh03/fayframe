"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import SponsorCard, { SponsorEmptySlot } from "@/components/sponsors/sponsor-card";
import { SPONSOR_PRICING } from "@/lib/sponsors/pricing";
import type { SponsorSlotPublic } from "@/lib/sponsors/types";
import { cn } from "@/lib/utils";
import { track } from "@/lib/analytics/track";
import { AnalyticsEvents } from "@/lib/analytics/events";

type Props = {
  sponsorContactEmail?: string | null;
};

export default function AdvertiseClient({ sponsorContactEmail = null }: Props) {
  const params = useSearchParams();
  const initialFrame = Number(params.get("frame") || 0);

  const [country, setCountry] = useState<"IN" | "OTHER">("OTHER");
  const [slots, setSlots] = useState<SponsorSlotPublic[]>([]);
  const [slotNumber, setSlotNumber] = useState(
    initialFrame >= 1 && initialFrame <= 12 ? initialFrame : 1
  );
  const [brandName, setBrandName] = useState("");
  const [tagline, setTagline] = useState("");
  const [destinationUrl, setDestinationUrl] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [logoPath, setLogoPath] = useState("");
  const [logoPreview, setLogoPreview] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptRights, setAcceptRights] = useState(false);
  const [acceptClaims, setAcceptClaims] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const pricing = country === "IN" ? SPONSOR_PRICING.inr : SPONSOR_PRICING.usd;

  const mailtoHref = useMemo(() => {
    if (!sponsorContactEmail) return null;
    const subject = encodeURIComponent("Fayframe Sponsorship Request");
    const body = encodeURIComponent(
      [
        "Brand name:",
        "Tagline:",
        "Website:",
        "Preferred slot:",
        "Contact email:",
        "Additional information:",
        "",
        "(Please attach your brand logo.)",
      ].join("\n")
    );
    return `mailto:${sponsorContactEmail}?subject=${subject}&body=${body}`;
  }, [sponsorContactEmail]);

  useEffect(() => {
    track(AnalyticsEvents.advertise_page_viewed, {
      tool_name: "advertise",
      placement: "advertise_page",
    });
  }, []);

  useEffect(() => {
    fetch("/api/geo")
      .then((r) => r.json())
      .then((d) => {
        if (d?.country === "IN") setCountry("IN");
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    fetch(`/api/sponsors/slots?country=${country}`)
      .then((r) => r.json())
      .then((d) => setSlots(d.slots || []))
      .catch(() => setSlots([]));
  }, [country]);

  const selected = useMemo(
    () => slots.find((s) => s.slotNumber === slotNumber),
    [slots, slotNumber]
  );

  const previewSponsor = {
    id: "preview",
    slotNumber,
    brandName: brandName || "Your brand",
    tagline: tagline || "Your tagline",
    logoUrl: logoPreview || "/placeholder-logo.png",
  };

  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    const local = URL.createObjectURL(file);
    setLogoPreview(local);
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/sponsors/logo", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Logo upload failed");
      setLogoPath("");
      return;
    }
    setLogoPath(data.path);
  };

  const submit = async () => {
    setBusy(true);
    setError("");
    track(AnalyticsEvents.sponsor_application_started, {
      slot_number: slotNumber,
    });
    track(AnalyticsEvents.advertise_form_started, {
      tool_name: "advertise",
      placement: "advertise_form",
      slot_number: slotNumber,
    });
    try {
      const applyRes = await fetch("/api/sponsors/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandName,
          tagline,
          destinationUrl,
          email,
          notes,
          slotNumber,
          logoPrivatePath: logoPath,
          country,
          acceptTerms,
          acceptRights,
          acceptClaims,
        }),
      });
      const applyData = await applyRes.json();
      if (!applyRes.ok) throw new Error(applyData.error || "Apply failed");
      setSubmittedId(applyData.applicationId);
      track(AnalyticsEvents.sponsor_application_submitted, {
        slot_number: slotNumber,
      });
      track(AnalyticsEvents.advertise_form_submitted, {
        tool_name: "advertise",
        placement: "advertise_form",
        slot_number: slotNumber,
      });
      track(AnalyticsEvents.generate_lead, {
        lead_type: "sponsor_application",
        slot_number: slotNumber,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (submittedId) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-border bg-surface p-8 text-center">
        <p className="ff-kicker">Request received</p>
        <h2 className="mt-2 text-2xl font-semibold text-forest">
          Thanks — your sponsorship request is in review
        </h2>
        <p className="mt-3 text-sm text-muted-foreground">
          No payment has been taken. We emailed a confirmation to{" "}
          <strong className="text-foreground">{email}</strong>. If we approve
          your placement, you will receive a secure payment link by email.
        </p>
        <p className="mt-4 text-xs text-muted-foreground">
          Reference: {submittedId}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild className="min-h-11">
            <Link href="/advertise/status">Check application status</Link>
          </Button>
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => {
              setSubmittedId(null);
              setBrandName("");
              setTagline("");
              setDestinationUrl("");
              setNotes("");
              setLogoPath("");
              setLogoPreview("");
              setAcceptTerms(false);
              setAcceptRights(false);
              setAcceptClaims(false);
            }}
          >
            Submit another request
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-forest">What you get</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li>✓ One numbered homepage frame</li>
            <li>✓ Logo, brand name, and one-line tagline</li>
            <li>✓ Inclusion in rotating tool-page sponsor areas</li>
            <li>✓ Basic impression and click reporting</li>
            <li>✓ Monthly subscription — cancel anytime</li>
            <li>✓ Free to submit — pay only after approval</li>
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            Audience reach, impressions, clicks, and conversions are{" "}
            <strong className="text-foreground">not guaranteed</strong>.
          </p>
          <p className="mt-3 text-sm font-medium text-forest">{pricing.copy}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Payment is requested only after approval.
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-surface p-5">
          <h2 className="text-lg font-semibold text-forest">What we accept</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Creative tools, photo/video apps, fonts, templates, creator utilities,
            and relevant education.
          </p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Not allowed
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {[
              "Gambling",
              "Crypto trading",
              "Adult",
              "Weapons",
              "Loans",
              "Misleading claims",
              "Malware",
            ].map((t) => (
              <span
                key={t}
                className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] text-muted-foreground"
              >
                {t}
              </span>
            ))}
          </div>
          <p className="mt-4 text-sm">
            Policy:{" "}
            <Link href="/advertise/terms" className="underline">
              Terms
            </Link>{" "}
            ·{" "}
            <Link href="/advertise/refund-policy" className="underline">
              Refunds
            </Link>
          </p>
        </div>
      </div>

      <section>
        <h2 className="text-xl font-semibold text-forest">Pick a frame</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Twelve homepage frames. Left-to-right, two rows of six on wide screens.
          Multiple brands may request the same open frame — we approve one, then
          that advertiser pays to go live.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {slots.map((slot) => {
            const selectable =
              slot.status === "available" || slot.status === "held";
            // Held = temporary payment window for another approved brand; still show as busy
            const canSelect = slot.status === "available";
            return canSelect ? (
              <SponsorEmptySlot
                key={slot.slotNumber}
                slotNumber={slot.slotNumber}
                priceLabel={slot.priceLabel}
                selected={slotNumber === slot.slotNumber}
                onSelect={() => setSlotNumber(slot.slotNumber)}
              />
            ) : (
              <div
                key={slot.slotNumber}
                className={cn(
                  "relative flex min-h-[9.5rem] flex-col items-center justify-center rounded-xl border px-2 text-center",
                  slot.active
                    ? "border-border bg-white"
                    : "border-border bg-surface opacity-60",
                  selectable && !canSelect ? "cursor-not-allowed" : ""
                )}
              >
                <span className="absolute left-2 top-2 text-[10px] font-semibold">
                  {String(slot.slotNumber).padStart(2, "0")}
                </span>
                {slot.active ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={slot.active.logoUrl}
                      alt=""
                      className="h-12 w-12 object-contain"
                    />
                    <p className="mt-1 text-sm font-medium">{slot.active.brandName}</p>
                    <p className="text-[11px] text-muted-foreground">Taken</p>
                  </>
                ) : (
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    {slot.status === "held"
                      ? "Reserved · payment pending"
                      : slot.status.replace(/_/g, " ")}
                  </p>
                )}
              </div>
            );
          })}
        </div>
        {selected && (
          <p className="mt-2 text-sm text-muted-foreground">
            Selected frame {String(slotNumber).padStart(2, "0")} · {selected.priceLabel}
            {" · "}
            Payment is requested only after approval.
          </p>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)]">
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-xl font-semibold text-forest">Submit online</h2>
            {mailtoHref ? (
              <a
                href={mailtoHref}
                className="text-sm text-forest underline underline-offset-2"
              >
                Prefer email?
              </a>
            ) : null}
          </div>
          <p className="text-sm text-muted-foreground">
            Submit your brand for review. You&apos;ll receive a payment link by
            email if your placement is approved. No payment is required to submit
            a request.
          </p>
          <label className="grid gap-1.5 text-sm">
            <span className="flex justify-between text-muted-foreground">
              Brand name
              <span>
                {brandName.length}/16
              </span>
            </span>
            <input
              className="ff-form-control"
              maxLength={16}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="Your brand"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="flex justify-between text-muted-foreground">
              Tagline
              <span>{tagline.length}/25</span>
            </span>
            <input
              className="ff-form-control"
              maxLength={25}
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              placeholder="What you do, in a few words"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">Link (https only)</span>
            <input
              className="ff-form-control"
              value={destinationUrl}
              onChange={(e) => setDestinationUrl(e.target.value)}
              placeholder="https://yourbrand.com"
            />
          </label>
          <div className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">
              Logo — PNG, JPG, WebP, or sanitized SVG · max 2&nbsp;MB · ~128×128
            </span>
            <input
              type="file"
              className="ff-form-file max-w-full"
              accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={(e) => onLogo(e.target.files?.[0])}
            />
            {logoPreview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoPreview}
                alt="Logo preview"
                className="mt-2 h-20 w-20 rounded-lg border border-border object-contain"
              />
            )}
          </div>
          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">Your email</span>
            <input
              type="email"
              className="ff-form-control"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@yourbrand.com"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="text-muted-foreground">Anything else (optional)</span>
            <textarea
              className="ff-form-control min-h-[6rem] py-2.5"
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          <div className="space-y-2 text-sm">
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
              />
              <span>
                I accept the{" "}
                <Link href="/advertise/terms" className="underline">
                  sponsorship terms
                </Link>
                .
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={acceptRights}
                onChange={(e) => setAcceptRights(e.target.checked)}
              />
              <span>
                I own or have permission to use this logo and promotional copy.
              </span>
            </label>
            <label className="flex items-start gap-2">
              <input
                type="checkbox"
                className="mt-1"
                checked={acceptClaims}
                onChange={(e) => setAcceptClaims(e.target.checked)}
              />
              <span>
                My destination URL and marketing claims are accurate and lawful.
              </span>
            </label>
          </div>

          {error && (
            <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <Button
            className="min-h-12 w-full"
            disabled={busy}
            onClick={submit}
          >
            {busy ? "Submitting…" : "Submit sponsorship request"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Submit your request for free. Pay only after your sponsorship is
            approved. Pricing shown above ({pricing.introDisplay} first month,
            then {pricing.recurringDisplay}/month) is charged via Dodo Payments
            only after approval. Sponsorship does not include Fayframe Pro.
          </p>
        </section>

        <aside className="h-fit rounded-2xl border border-border bg-surface p-4 lg:sticky lg:top-4">
          <h3 className="text-sm font-semibold text-forest">
            Preview: frame {String(slotNumber).padStart(2, "0")}
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Exactly as visitors will see it (shared SponsorCard).
          </p>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            On a computer
          </p>
          <div className="mt-2 rounded-xl border border-dashed border-border p-3">
            <SponsorCard sponsor={previewSponsor} preview variant="desktop" />
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            On a phone
          </p>
          <div className="mt-2 rounded-xl border border-dashed border-border p-3">
            <SponsorCard sponsor={previewSponsor} preview variant="mobile" />
          </div>
        </aside>
      </div>
    </div>
  );
}
