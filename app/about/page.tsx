import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { getSiteUrl } from "@/lib/seo/site";

export const metadata: Metadata = {
  title: "About Fayframe",
  description:
    "Fayframe builds focused creative tools: text behind image and background removal that run on-device in your browser.",
  alternates: { canonical: `${getSiteUrl()}/about` },
};

export default function AboutPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <section className="ff-section prose prose-invert max-w-3xl dark:prose-invert">
        <h1>About Fayframe</h1>
        <p>
          Fayframe is a focused creative product. Our first public tools are a
          free <Link href="/text-behind-image">Text Behind Image</Link> editor
          and a standalone{" "}
          <Link href="/remove-background">Remove Background</Link> workflow.
        </p>
        <p>
          Subject separation uses the existing on-device IMG.LY background-removal
          stack. We do not market unfinished studios (Pop-Out, Poster, Polaroid)
          as customer-facing products.
        </p>
        <p>
          The project retains AGPL obligations for the application and IMG.LY
          dependency — see the repository LICENSE and licensing documentation.
        </p>
      </section>
    </div>
  );
}
