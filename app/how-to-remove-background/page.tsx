import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { getSiteUrl } from "@/lib/seo/site";
import { JsonLd } from "@/components/seo/json-ld";

export const metadata: Metadata = {
  title: "How to remove a background from an image",
  description:
    "Step-by-step: make a transparent PNG, refine hair and edges, and choose PNG, WebP, or JPEG export with Fayframe.",
  alternates: { canonical: `${getSiteUrl()}/how-to-remove-background` },
};

export default function HowToRemoveBgPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "How to remove a background from an image",
          datePublished: "2026-12-04",
          dateModified: "2026-12-04",
          author: { "@type": "Organization", name: "Fayframe" },
        }}
      />
      <article className="ff-section mx-auto max-w-3xl space-y-4">
        <h1 className="text-4xl">How to remove a background from an image</h1>
        <p className="text-muted-foreground">
          Direct answer: open{" "}
          <Link className="underline" href="/remove-background">
            Remove Background
          </Link>
          , upload your photo, wait for on-device subject detection, preview the
          transparent cutout, then download PNG or WebP.
        </p>
        <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
          <li>Upload a supported image.</li>
          <li>Review the checkerboard preview (transparency).</li>
          <li>Use before/after to compare with the original.</li>
          <li>Refine edges with free local erase, restore, and edge tools when needed.</li>
          <li>
            Export PNG/WebP with alpha, or JPEG with a solid background colour.
          </li>
        </ol>
        <p className="text-sm text-muted-foreground">
          JPEG never keeps transparency. PNG and WebP do. Do not expect silent
          AI upscaling — exports resize your cutout only.
        </p>
      </article>
    </div>
  );
}
