import type { Metadata } from "next";
import SiteHeader from "@/components/site/site-header";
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
          Vercel Analytics / Speed Insights and Google AdSense may set cookies or
          collect usage metrics on marketing pages. Ads are not placed on the
          main editor canvas, upload CTA, download controls, or checkout.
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
    </div>
  );
}
