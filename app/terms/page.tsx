import type { Metadata } from "next";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import { getSiteUrl } from "@/lib/seo/site";

export const metadata: Metadata = {
  title: "Terms of Use — Fayframe",
  description:
    "Terms for using Fayframe’s text behind image and background remover tools.",
  alternates: { canonical: `${getSiteUrl()}/terms` },
};

export default function TermsPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="ff-section mx-auto max-w-3xl space-y-4 text-sm leading-relaxed text-muted-foreground">
        <h1 className="text-4xl text-foreground">Terms of Use</h1>
        <p>Last updated: 4 December 2026</p>
        <p>
          Fayframe provides browser-based creative tools. You are responsible for
          the photos you upload and for having rights to use them. Paid plans are
          billed through Dodo Payments according to the plan you select.
        </p>
        <p>
          The software is distributed under AGPL-3.0 with additional AGPL
          obligations from the IMG.LY background-removal package. We do not claim
          proprietary commercial clearance for that stack. See the repository
          LICENSE and licensing documentation.
        </p>
        <p>
          Contact:{" "}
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
