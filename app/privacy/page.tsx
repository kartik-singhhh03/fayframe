import type { Metadata } from "next";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import { getSiteUrl } from "@/lib/seo/site";

export const metadata: Metadata = {
  title: "Privacy Policy — Fayframe",
  description:
    "How Fayframe handles authentication, subscriptions, analytics, and on-device image processing.",
  alternates: { canonical: `${getSiteUrl()}/privacy` },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="ff-section mx-auto max-w-3xl space-y-4 text-sm leading-relaxed text-muted-foreground">
        <h1 className="text-4xl text-foreground">Privacy Policy</h1>
        <p>Last updated: 4 December 2026</p>
        <h2 className="text-xl text-foreground">Image processing</h2>
        <p>
          Text Behind Image and Remove Background run subject segmentation in
          your browser using @imgly/background-removal. Source photos are not
          uploaded to Supabase or a paid cloud segmentation API for cutout.
          Local autosave (IndexedDB) may store project data in your browser until
          you clear it.
        </p>
        <h2 className="text-xl text-foreground">Accounts and billing</h2>
        <p>
          Optional Google sign-in via Supabase stores profile and subscription
          fields. Payments use Dodo Payments; webhooks update entitlement status.
          We do not use Stripe for new checkouts.
        </p>
        <h2 className="text-xl text-foreground">Sponsorships</h2>
        <p>
          If you buy a sponsorship, we store your brand name, tagline, destination
          URL, contact email, logo files (private until approved), and billing
          identifiers from Dodo. Aggregate impression and click counts are stored
          for campaign reporting without fingerprinting visitors. Sponsorship
          billing does not grant Fayframe Pro. See{" "}
          <a className="underline" href="/advertise/terms">
            sponsorship terms
          </a>
          .
        </p>
        <h2 className="text-xl text-foreground">Analytics and ads</h2>
        <p>
          Vercel Analytics / Speed Insights may collect aggregated usage metrics.
          Google AdSense advertising on Fayframe is disabled by default. When
          advertising is enabled, a Display Ad unit may appear only on the
          homepage between the closing call-to-action and the brand signature —
          not on editor canvases, upload/download controls, pricing checkout, or
          account pages. Ads are not Auto Ads site-wide.
        </p>
        <p>
          For visitors in the European Economic Area (EEA), the United Kingdom,
          and Switzerland, personalized ads require a Google-certified consent
          management platform (CMP) that supports the IAB Transparency and
          Consent Framework (TCF). Fayframe does not treat this privacy policy
          alone as consent. Until a certified CMP is integrated and declared
          ready, Fayframe will not load the AdSense script or request ads.
          Non-personalized or region-gated serving will follow Google&apos;s and
          applicable legal requirements once CMP handling is in place.
        </p>
        <h2 className="text-xl text-foreground">Short-lived activity measurement</h2>
        <p>
          Fayframe may store a short-lived, opaque first-party visitor identifier
          (HttpOnly cookie) and hashed heartbeat timestamps to estimate how many
          browsers are active in the last five minutes. We do not store raw IP
          addresses for this feature, and we do not use the public homepage
          “People Using” demo animation as analytics. Hashed presence records are
          deleted after a short retention window (typically within 48 hours).
          Administrators can view aggregate active counts; the public site may
          show either an activity preview or the live aggregate, depending on an
          admin setting.
        </p>
        <h2 className="text-xl text-foreground">Contact</h2>
        <p>
          Privacy requests:{" "}
          <a className="underline" href="mailto:hello@fayframe.com">
            hello@fayframe.com
          </a>
          .
        </p>
      </article>
      <SiteFooter />
    </div>
  );
}
