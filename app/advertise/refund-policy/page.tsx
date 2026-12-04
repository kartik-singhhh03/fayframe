import type { Metadata } from "next";
import SiteHeader from "@/components/site/site-header";

export const metadata: Metadata = {
  title: "Sponsorship refund policy",
};

export default function AdvertiseRefundPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="ff-section mx-auto max-w-3xl space-y-4 text-sm leading-relaxed text-muted-foreground">
        <h1 className="text-3xl text-forest">Sponsorship refund policy</h1>
        <p>
          If your sponsorship application is rejected after a successful first
          payment, Fayframe will refund that initial payment in full via Dodo
          Payments and cancel the subscription so it does not renew.
        </p>
        <p>
          After an advertisement is approved and live, fees for the current paid
          period are generally non-refundable. You may cancel renewal anytime; the
          placement remains through the verified paid-through date (subject to
          moderation for policy violations).
        </p>
        <p>
          Slot-conflict cases (payment settles after another sponsor secured the
          frame) receive a refund and are not published.
        </p>
      </article>
    </div>
  );
}
