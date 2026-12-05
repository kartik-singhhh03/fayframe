import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata("/advertise/refund-policy");

export default function AdvertiseRefundPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="ff-section mx-auto max-w-3xl space-y-4 text-sm leading-relaxed text-muted-foreground">
        <h1 className="text-3xl text-forest">Sponsorship refund policy</h1>
        <p>
          Submitting a sponsorship request does not take payment. If we decline a
          request before approval, nothing was charged — no refund is needed.
        </p>
        <p>
          After approval, you receive a time-limited payment link. If you do not
          complete payment before the deadline, the slot hold is released and no
          charge applies.
        </p>
        <p>
          After an advertisement is approved, paid, and live, fees for the current
          paid period are generally non-refundable. You may cancel renewal anytime;
          the placement remains through the verified paid-through date (subject to
          moderation for policy violations).
        </p>
        <p>
          Slot-conflict cases (payment settles after another sponsor secured the
          frame) receive a refund and are not published.
        </p>
        <p>
          Overview:{" "}
          <Link href="/advertise" className="underline">
            Advertise on Fayframe
          </Link>
          .
        </p>
      </article>
    </div>
  );
}
