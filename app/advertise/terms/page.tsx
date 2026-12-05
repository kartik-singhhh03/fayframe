import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata("/advertise/terms");

export default function AdvertiseTermsPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="ff-section mx-auto max-w-3xl space-y-4 text-sm leading-relaxed text-muted-foreground">
        <h1 className="text-3xl text-forest">Sponsorship terms</h1>
        <p>
          Fayframe sponsorships are paid placements. Inventory is limited to twelve
          homepage frames. Submitting a sponsorship request is free and does not
          charge your card. Ads are manually reviewed. Payment is requested only
          after approval, via a secure link that expires if unpaid. Subscriptions
          renew monthly unless cancelled. Placement ends at the paid-through date
          after cancellation. Impressions and clicks are not guaranteed. Advertisers
          must own or have rights to creative assets. Fayframe may pause unsafe or
          misleading advertising. Payments are processed by Dodo Payments as merchant
          of record. Sponsorship does not include Fayframe Pro access.
        </p>
        <p>
          See also the{" "}
          <Link href="/advertise/refund-policy" className="underline">
            refund policy
          </Link>{" "}
          and the{" "}
          <Link href="/advertise" className="underline">
            advertise overview
          </Link>
          .
        </p>
      </article>
    </div>
  );
}
