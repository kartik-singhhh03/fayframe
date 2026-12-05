import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import { buildPageMetadata } from "@/lib/seo/site";
import { JsonLd } from "@/components/seo/json-ld";
import { articleJsonLd, breadcrumbJsonLd } from "@/lib/seo/jsonld";

export const metadata: Metadata = buildPageMetadata(
  "/how-to-use-text-behind-image"
);

export default function HowToTextBehindPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          {
            name: "How to put text behind a person",
            path: "/how-to-use-text-behind-image",
          },
        ])}
      />
      <JsonLd
        data={articleJsonLd({
          headline: "How to put text behind a person in a photo",
          path: "/how-to-use-text-behind-image",
          datePublished: "2026-12-04",
          dateModified: "2026-12-05",
        })}
      />
      <article className="ff-section mx-auto max-w-3xl space-y-4">
        <h1 className="text-4xl">How to use Text Behind Image</h1>
        <p className="text-muted-foreground">
          Direct answer: upload a photo in the{" "}
          <Link className="underline" href="/studio">
            Fayframe editor
          </Link>
          , wait for subject separation, place editable text behind the cutout,
          then export.
        </p>
        <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
          <li>Go to the free editor (no account required for the core flow).</li>
          <li>Upload JPG, PNG, or WEBP.</li>
          <li>Confirm the subject cutout lines up with the original.</li>
          <li>Add text or apply a style preset; keep layers editable.</li>
          <li>Adjust typography, depth, crop/zoom if needed.</li>
          <li>Export PNG/JPEG/WebP (PDF where Pro allows).</li>
        </ol>
        <p className="text-sm text-muted-foreground">
          Limitations: busy backgrounds and fine hair may need Pro mask
          refinement. Segmentation is on-device; very large files may be slow.
        </p>
        <p>
          Related:{" "}
          <Link className="underline" href="/text-behind-image">
            Text Behind Image overview
          </Link>{" "}
          ·{" "}
          <Link className="underline" href="/how-to-remove-background">
            How to remove a background
          </Link>
        </p>
      </article>
    </div>
  );
}
