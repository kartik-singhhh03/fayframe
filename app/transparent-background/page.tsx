import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import { Button } from "@/components/ui/button";
import { JsonLd } from "@/components/seo/json-ld";
import { buildPageMetadata } from "@/lib/seo/site";
import {
  articleJsonLd,
  breadcrumbJsonLd,
  faqPageJsonLd,
} from "@/lib/seo/jsonld";

export const metadata: Metadata = buildPageMetadata("/transparent-background");

const faqs = [
  {
    q: "What is a transparent background?",
    a: "A transparent background means the area around your subject has no opaque fill. When you place the file on another design, that area stays see-through so the subject sits cleanly on any backdrop.",
  },
  {
    q: "Which file formats keep transparency?",
    a: "PNG and WebP can store an alpha channel. JPEG cannot — it always flattens to a solid background.",
  },
  {
    q: "How do I make a transparent PNG with Fayframe?",
    a: "Open Remove Background, upload a JPG/PNG/WEBP, wait for on-device subject detection, preview on the checkerboard, then export PNG or WebP.",
  },
  {
    q: "Is processing uploaded to a paid cutout API?",
    a: "Subject separation runs in your browser with the existing IMG.LY background-removal engine. Fayframe does not send your source photo to a paid cloud segmentation API for this step.",
  },
];

export default function TransparentBackgroundPage() {
  const path = "/transparent-background";
  const faqLd = faqPageJsonLd(faqs);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Transparent background", path },
        ])}
      />
      <JsonLd
        data={articleJsonLd({
          headline: "Transparent background maker — free PNG & WebP cutouts",
          description:
            "Create a transparent background from a photo in your browser with Fayframe.",
          path,
          datePublished: "2026-12-05",
          dateModified: "2026-12-05",
        })}
      />
      {faqLd ? <JsonLd data={faqLd} /> : null}

      <article className="ff-section mx-auto max-w-3xl">
        <nav className="mb-4 text-sm text-muted-foreground" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden> / </span>
          <span>Transparent background</span>
        </nav>
        <p className="ff-kicker">Background removal</p>
        <h1 className="text-4xl md:text-5xl">
          Make a transparent background online
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          Direct answer: upload a photo to Fayframe’s{" "}
          <Link className="underline underline-offset-2" href="/remove-background">
            Remove Background
          </Link>{" "}
          tool, detect the subject in your browser, preview transparency on a
          checkerboard, then export PNG or WebP with an alpha channel.
        </p>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl">When you need transparency</h2>
          <p className="text-muted-foreground">
            Creators use transparent cutouts for social posts, thumbnails,
            product mockups, and layered designs. A clean alpha edge lets the
            subject sit on any colour or image without a white box.
          </p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl">Steps in Fayframe</h2>
          <ol className="list-decimal space-y-2 pl-5 text-muted-foreground">
            <li>Open the free Remove Background page.</li>
            <li>Upload a JPG, PNG, or WEBP (guest editing is supported).</li>
            <li>Wait for on-device subject detection.</li>
            <li>Preview on the checkerboard; refine edges if needed (Pro for advanced tools).</li>
            <li>Export PNG or WebP for transparency, or JPEG with a solid fill.</li>
          </ol>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl">Limitations (honest)</h2>
          <ul className="list-disc space-y-2 pl-5 text-muted-foreground">
            <li>Busy backgrounds and fine hair may need mask refinement.</li>
            <li>Very large files can be slow because segmentation runs on-device.</li>
            <li>JPEG exports cannot keep transparency.</li>
            <li>Results vary by photo; Fayframe does not guarantee perfect edges on every image.</li>
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-2xl">Related tools</h2>
          <p className="text-muted-foreground">
            Need typography behind the subject instead? Use{" "}
            <Link className="underline" href="/text-behind-image">
              Text Behind Image
            </Link>
            . Step-by-step guide:{" "}
            <Link className="underline" href="/how-to-remove-background">
              How to remove a background
            </Link>
            .
          </p>
        </section>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/remove-background">Open background remover</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/pricing">View pricing</Link>
          </Button>
        </div>

        <section className="mt-12 space-y-4">
          <h2 className="text-2xl">FAQs</h2>
          {faqs.map((f) => (
            <div key={f.q}>
              <h3 className="font-medium text-forest">{f.q}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </section>

      </article>
      <SiteFooter />
    </div>
  );
}
