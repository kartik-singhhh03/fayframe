import type { Metadata } from "next";
import SiteHeader from "@/components/site/site-header";
import { getSiteUrl } from "@/lib/seo/site";

export const metadata: Metadata = {
  title: "Contact Fayframe",
  description: "Contact Fayframe for product, billing, and privacy questions.",
  alternates: { canonical: `${getSiteUrl()}/contact` },
};

export default function ContactPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section max-w-3xl">
        <h1 className="text-4xl">Contact</h1>
        <p className="mt-4 text-muted-foreground">
          For product support, billing, or privacy requests, email{" "}
          <a className="underline" href="mailto:hello@fayframe.com">
            hello@fayframe.com
          </a>
          . Replace this address with your production inbox before launch.
        </p>
      </section>
    </div>
  );
}
