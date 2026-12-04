import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import RemoveBgClient from "@/components/remove-bg/remove-bg-client";
import AdSenseSlot from "@/components/ads/adsense-slot";
import ToolSponsors from "@/components/sponsors/tool-sponsors";
import { getSiteUrl } from "@/lib/seo/site";
import { JsonLd } from "@/components/seo/json-ld";

const title = "Free Background Remover Online — Transparent PNG";
const description =
  "Remove image backgrounds online with Fayframe. Separate people and objects, preview transparent backgrounds, refine edges and download PNG or WebP images.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${getSiteUrl()}/remove-background` },
  openGraph: {
    title,
    description,
    url: `${getSiteUrl()}/remove-background`,
    type: "website",
    siteName: "Fayframe",
  },
  twitter: { card: "summary_large_image", title, description },
};

const faqs = [
  {
    q: "How do I remove a background from an image?",
    a: "Upload a JPG, PNG, or WEBP on this page. Fayframe detects the main subject in your browser, then shows a transparent cutout you can preview and download.",
  },
  {
    q: "How does a transparent PNG work?",
    a: "PNG can store an alpha channel. Empty pixels stay see-through when you place the file on another design. JPEG cannot store transparency.",
  },
  {
    q: "Will my photo be uploaded for AI processing?",
    a: "Subject separation runs on-device with the existing IMG.LY background-removal engine. We do not send your source photo to a paid cloud segmentation API for this step.",
  },
  {
    q: "PNG vs WebP vs JPEG for backgrounds?",
    a: "Use PNG or WebP when you need transparency. Use JPEG only when you want a solid colour behind the subject — JPEG always flattens alpha.",
  },
];

export default function RemoveBackgroundPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: "Fayframe Remove Background",
          applicationCategory: "MultimediaApplication",
          operatingSystem: "Web",
          offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
          },
          description,
          url: `${getSiteUrl()}/remove-background`,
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
          <span>Remove Background</span>
        </nav>
        <p className="ff-kicker">Remove Background</p>
        <h1 className="text-4xl md:text-6xl">
          Remove a background from an image online
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Make a transparent background in your browser. Upload a photo, detect
          the subject, preview on a checkerboard, refine edges if needed, then
          download PNG or WebP with a clean alpha channel — or JPEG with a solid
          colour fill.
        </p>
        <div className="mt-8">
          <RemoveBgClient />
        </div>
      </section>

      <section className="ff-section border-t border-border">
        <h2 className="text-2xl md:text-4xl">How transparent backgrounds work</h2>
        <ol className="mt-6 list-decimal space-y-3 pl-5 text-muted-foreground">
          <li>Upload a supported image (JPG, PNG, WEBP).</li>
          <li>The model loads lazily and separates the foreground subject.</li>
          <li>Preview the cutout on checkerboard, white, black, or a custom colour.</li>
          <li>Optionally refine hair and edges with free local brush and edge tools.</li>
          <li>Export transparent PNG/WebP, or JPEG with a chosen background.</li>
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">
          Complex hair, thin straps, and busy backgrounds can leave soft edges —
          use Refine edges when available. This tool does not claim AI
          “enhancement” upscales.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link className="underline" href="/how-to-remove-background">
            Full how-to guide
          </Link>
          <Link className="underline" href="/text-behind-image">
            Text Behind Image editor
          </Link>
          <Link className="underline" href="/pricing">
            Pricing
          </Link>
        </div>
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
      </section>

      <ToolSponsors placement="remove_background" />

      <section className="ff-section border-t border-border">
        <AdSenseSlot placement="landing" className="mx-auto max-w-3xl" />
      </section>
    </div>
  );
}
