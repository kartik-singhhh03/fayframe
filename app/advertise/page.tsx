import type { Metadata } from "next";
import { Suspense } from "react";
import SiteHeader from "@/components/site/site-header";
import AdvertiseClient from "@/components/sponsors/advertise-client";
import { getSiteUrl } from "@/lib/seo/site";

export const metadata: Metadata = {
  title: "Sponsor a spot on Fayframe",
  description:
    "Put your brand in front of creators using Fayframe’s free creative tools. Monthly sponsorship with manual review.",
  alternates: { canonical: `${getSiteUrl()}/advertise` },
};

export default function AdvertisePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section">
        <p className="ff-kicker">Advertise</p>
        <h1 className="text-4xl md:text-6xl">Sponsor a spot on Fayframe</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Your brand gets a dedicated frame on our homepage and inclusion in our
          creator-tool sponsor placements. Your sponsorship helps us keep our
          creative tools free.
        </p>
        <div className="mt-10">
          <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
            <AdvertiseClient />
          </Suspense>
        </div>
      </section>
    </div>
  );
}
