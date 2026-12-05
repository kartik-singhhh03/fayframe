import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { buildPageMetadata } from "@/lib/seo/site";
import { JsonLd } from "@/components/seo/json-ld";
import { articleJsonLd, breadcrumbJsonLd } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildPageMetadata("/how-to-remove-background");

export default function HowToRemoveBgPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          {
            name: "How to remove a background",
            path: "/how-to-remove-background",
          },
        ])}
      />
      <JsonLd
        data={articleJsonLd({
          headline: "How to remove a background from an image",
          path: "/how-to-remove-background",
          datePublished: "2026-12-04",
          dateModified: "2026-12-05",
        })}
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
          <li>Refine edges if needed.</li>
          <li>Export PNG/WebP for alpha, or JPEG with a solid fill.</li>
        </ol>
        <p className="text-sm text-muted-foreground">
          Related:{" "}
          <Link className="underline" href="/transparent-background">
            Transparent background explainer
          </Link>{" "}
          ·{" "}
          <Link className="underline" href="/remove-background">
            Open the tool
          </Link>
        </p>
      </article>
    </div>
  );
}
