import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import AdSenseSlot from "@/components/ads/adsense-slot";
import ToolSponsors from "@/components/sponsors/tool-sponsors";
import { getSiteUrl } from "@/lib/seo/site";
import { JsonLd } from "@/components/seo/json-ld";

const title = "Text Behind Image Editor — Free online typography photo tool";
const description =
  "Put text behind a person in a photo. On-device subject separation, editable typography, live preview, and export. No account required for the core Text Behind Image workflow.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${getSiteUrl()}/text-behind-image` },
  openGraph: {
    title,
    description,
    url: `${getSiteUrl()}/text-behind-image`,
    type: "website",
    siteName: "Fayframe",
  },
  twitter: { card: "summary_large_image", title, description },
};

const faqs = [
  {
    q: "What is text behind image?",
    a: "It is a photo effect where typography sits behind a person or object. The subject stays sharp in front while large type peeks from behind.",
  },
  {
    q: "How does foreground separation work?",
    a: "Fayframe runs subject segmentation in your browser with the IMG.LY background-removal engine, then composites text between the original photo and the cutout layer.",
  },
  {
    q: "Do I need an account?",
    a: "No. The core Text Behind Image workflow works as a guest. Sign in when you want to manage a Pro subscription.",
  },
  {
    q: "What can I export?",
    a: "PNG, JPEG, WebP, and PDF (Pro for PDF/HD where gated), including common social sizes and original resolution.",
  },
];

export default function TextBehindLandingPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "Fayframe Text Behind Image",
          applicationCategory: "MultimediaApplication",
          operatingSystem: "Web",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          description,
          url: `${getSiteUrl()}/text-behind-image`,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }}
      />

      <section className="ff-section">
        <nav className="mb-4 text-sm text-muted-foreground" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden> / </span>
          <span>Text Behind Image</span>
        </nav>
        <p className="ff-kicker">Text Behind Image</p>
        <h1 className="text-4xl md:text-6xl">
          Put text behind a person in a photo
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Text behind image (also called text behind subject) places editable
          typography behind a foreground cutout. Upload a portrait, separate the
          subject on-device, style your headline, and export — without requiring
          an account for the basic editor.
        </p>
        <div className="ff-cta-row mt-8">
          <Button asChild size="lg">
            <Link href="/studio">Open free editor</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/how-to-use-text-behind-image">How to use</Link>
          </Button>
        </div>
      </section>

      <section className="ff-section border-t border-border">
        <h2 className="text-2xl md:text-4xl">How to create the effect</h2>
        <ol className="mt-6 list-decimal space-y-3 pl-5 text-muted-foreground">
          <li>Open the editor and upload a JPG, PNG, or WEBP.</li>
          <li>Wait for subject detection (progress shows while the model runs).</li>
          <li>Add or pick a style preset — layers stay fully editable.</li>
          <li>Tune font, colour, position, depth, and effects.</li>
          <li>Export PNG, JPEG, WebP, or PDF (where your plan allows).</li>
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">
          Supported inputs: JPG, PNG, WEBP. Preview and export share the same
          composition engine so downloads match what you see.
        </p>
      </section>

      <section className="ff-section border-t border-border">
        <h2 className="text-2xl">FAQs</h2>
        <div className="mt-6 space-y-4">
          {faqs.map((f) => (
            <div key={f.q}>
              <h3 className="font-medium">{f.q}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link className="underline" href="/remove-background">
            Remove Background tool
          </Link>
          <Link className="underline" href="/pricing">
            Pricing
          </Link>
        </div>
      </section>

      <ToolSponsors placement="studio" />

      <section className="ff-section border-t border-border">
        <AdSenseSlot placement="landing" className="mx-auto max-w-3xl" />
      </section>
    </div>
  );
}
