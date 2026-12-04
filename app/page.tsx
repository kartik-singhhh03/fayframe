"use client";

import Link from "next/link";
import Image from "next/image";
import SiteHeader from "@/components/site/site-header";
import HeroVisual from "@/components/site/hero-visual";
import TextBehindShowcase from "@/components/site/text-behind-showcase";
import BrandSignature from "@/components/site/brand-signature";
import { Button } from "@/components/ui/button";
import AdSenseSlot from "@/components/ads/adsense-slot";
import SponsorGridClient from "@/components/sponsors/sponsor-grid-client";
import { TEXT_BEHIND_PRESETS } from "@/constants/text-behind-presets";

const steps = [
  {
    n: "01",
    title: "Pick a tool",
    copy: "Text Behind Image for depth typography, or Remove Background for clean cutouts.",
  },
  {
    n: "02",
    title: "Upload on-device",
    copy: "Subject separation runs in your browser. Your photo is not sent to a paid cutout API.",
  },
  {
    n: "03",
    title: "Edit with intent",
    copy: "Typography, masks, preview backgrounds, and export — organised for phone and desktop.",
  },
  {
    n: "04",
    title: "Download",
    copy: "PNG, WebP, JPEG — and Pro options for HD, PDF, and edge refinement.",
  },
];

const faqs = [
  {
    q: "What can I do with Fayframe?",
    a: "Two focused tools: put typography behind a subject (Text Behind Image), or remove a background for a transparent PNG/WebP (Remove Background).",
  },
  {
    q: "Do I need design skills?",
    a: "No. Upload a photo, pick a style or preview background, tweak, and export.",
  },
  {
    q: "Where does processing happen?",
    a: "Subject separation runs on-device in your browser. Your photo is not sent to a paid AI API for cutout.",
  },
  {
    q: "Is it free?",
    a: "Yes — guest editing and core exports are available. Sign in and upgrade for higher limits, Pro styles, and advanced mask refinement.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden">
      <SiteHeader />

      {/* Hero — two-column editorial composition */}
      <section className="ff-hero">
        <div className="ff-hero-grid">
          <div className="ff-hero-copy-col">
            <p className="ff-kicker">Two creative tools · one calm studio</p>
            <h1 className="ff-hero-title">
              Create stunning images.
              <br />
              Remove backgrounds.
              <br />
              Bring your ideas to life.
            </h1>
            <p className="ff-hero-copy">
              Fayframe is a free online studio for text-behind-subject designs
              and transparent cutouts — on-device segmentation, editable
              typography, and exports that stay sharp on your phone.
            </p>
            <div className="ff-cta-row">
              <Button
                asChild
                size="lg"
                className="min-h-12 w-full rounded-full px-8 sm:w-auto"
              >
                <Link href="/studio">Try Text Behind Image</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="min-h-12 w-full rounded-full px-8 sm:w-auto"
              >
                <Link href="/remove-background">Remove Background</Link>
              </Button>
            </div>
            <div className="ff-hero-benefits">
              <span className="ff-hero-benefit">Typography behind subject</span>
              <span className="ff-hero-benefit">On-device cutouts</span>
              <span className="ff-hero-benefit">Phone-friendly studio</span>
            </div>
          </div>

          <div className="relative ff-hero-visual-enter">
            <HeroVisual />
          </div>
        </div>
      </section>

      {/* Compact Text Behind before/after showcase */}
      <TextBehindShowcase />

      {/* Sponsors — above Typography depth section */}
      <SponsorGridClient />

      {/* Text Behind visual section */}
      <section className="ff-section border-t border-border">
        <p className="ff-kicker">Text Behind Image</p>
        <h2 className="text-3xl md:text-5xl">Typography that sits in true depth.</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          The subject overlaps your type because the cutout is layered on top —
          not a flat sticker effect.
        </p>
        <div className="mt-10 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="ff-demo-card ff-demo-card-result">
            <p className="ff-demo-label">Finished composition</p>
            <div className="ff-demo-frame ff-demo-result min-h-[280px] md:aspect-[4/5]">
              <Image
                src="/demos/portrait-olive.jpg"
                alt=""
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 55vw"
                loading="lazy"
              />
              <p className="ff-demo-type !text-[clamp(2.5rem,10vw,5rem)]" aria-hidden>
                DEPTH
              </p>
              <Image
                src="/demos/portrait-olive-cutout.png"
                alt="Text behind image example with subject overlapping typography"
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 55vw"
                loading="lazy"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-2xl border border-border bg-surface-sage p-5">
              <h3 className="font-semibold text-forest">Portrait & creators</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Channel art, thumbnails, and personal branding with stacked type
                behind the face.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface p-5">
              <h3 className="font-semibold text-forest">Fashion & editorial</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Mastheads and issue titles that stay editable after the preset
                loads.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-surface-warm p-5 sm:col-span-2 lg:col-span-1">
              <h3 className="font-semibold text-forest">Product & campaigns</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Put a product shot in front of bold headlines for launch creatives.
              </p>
              <Button asChild variant="secondary" className="mt-4 min-h-11">
                <Link href="/studio">Start Text Behind</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Remove BG visual section */}
      <section className="ff-section border-t border-border">
        <p className="ff-kicker">Remove Background</p>
        <h2 className="text-3xl md:text-5xl">Transparent cutouts you can trust.</h2>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          Preview on a neutral checkerboard, compare before and after, then
          export PNG or WebP with alpha intact.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="ff-demo-card">
            <p className="ff-demo-label">Original</p>
            <div className="ff-demo-frame">
              <Image
                src="/demos/portrait-olive.jpg"
                alt="Original photo before background removal"
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 45vw"
                loading="lazy"
              />
            </div>
          </div>
          <div className="ff-demo-card">
            <p className="ff-demo-label">Transparent result</p>
            <div
              className="ff-demo-frame"
              style={{
                backgroundImage:
                  "linear-gradient(45deg,#ccc 25%,transparent 25%),linear-gradient(-45deg,#ccc 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#ccc 75%),linear-gradient(-45deg,transparent 75%,#ccc 75%)",
                backgroundSize: "16px 16px",
                backgroundPosition: "0 0,0 8px,8px -8px,-8px 0",
                backgroundColor: "#fff",
              }}
            >
              <Image
                src="/demos/portrait-olive-cutout.png"
                alt="Transparent PNG cutout on checkerboard preview"
                fill
                className="object-contain p-4"
                sizes="(max-width: 768px) 100vw, 45vw"
                loading="lazy"
              />
            </div>
          </div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            "Product photography",
            "Portrait cutouts",
            "Objects & props",
          ].map((label) => (
            <div
              key={label}
              className="rounded-xl border border-border bg-surface px-4 py-3 text-sm font-medium text-forest"
            >
              {label}
            </div>
          ))}
        </div>
        <Button asChild className="mt-6 min-h-12 rounded-full px-8">
          <Link href="/remove-background">Open background remover</Link>
        </Button>
      </section>

      {/* Choose your tool */}
      <section className="ff-section border-t border-border">
        <p className="ff-kicker">Choose your tool</p>
        <h2 className="text-3xl md:text-5xl">Two independent workflows.</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Each tool has its own page, editor, and exports — linked so you can
          switch without losing your place.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <Link
            href="/studio"
            className="group flex flex-col rounded-2xl border border-border bg-surface p-6 transition hover:border-sage md:p-8"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">
              Tool 01
            </p>
            <h3 className="mt-3 text-2xl font-semibold text-forest">
              Text Behind Image
            </h3>
            <p className="mt-3 flex-1 text-sm text-muted-foreground md:text-base">
              Separate the subject, place bold typography behind them, tune
              fonts and effects, then export for social and campaigns.
            </p>
            <span className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-forest group-hover:underline">
              Open editor →
            </span>
          </Link>
          <Link
            href="/remove-background"
            className="group flex flex-col rounded-2xl border border-border bg-surface p-6 transition hover:border-sage md:p-8"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark">
              Tool 02
            </p>
            <h3 className="mt-3 text-2xl font-semibold text-forest">
              Remove Background
            </h3>
            <p className="mt-3 flex-1 text-sm text-muted-foreground md:text-base">
              Detect people and objects, preview on a checkerboard, refine edges
              (Pro), and download transparent PNG or WebP — or JPEG with a solid
              fill.
            </p>
            <span className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-forest group-hover:underline">
              Open remover →
            </span>
          </Link>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="ff-section border-t border-border">
        <p className="ff-kicker">How it works</p>
        <h2 className="text-3xl md:text-5xl">Four steps. Two tools.</h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div key={step.n} className="rounded-2xl border border-border p-5">
              <p className="text-xs font-semibold tracking-[0.2em] text-sage-dark">
                {step.n}
              </p>
              <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.copy}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Styles */}
      <section id="styles" className="ff-section border-t border-border">
        <p className="ff-kicker">Typography styles</p>
        <h2 className="text-3xl md:text-5xl">Presets that stay editable.</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TEXT_BEHIND_PRESETS.map((preset) => (
            <Link
              key={preset.id}
              href={`/studio?preset=${preset.id}`}
              className="group overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-sage"
            >
              <div
                className="relative flex h-28 items-end p-4 sm:h-36"
                style={{
                  background: `linear-gradient(145deg, ${preset.swatch[1]}, ${preset.swatch[0]}55 60%, ${preset.swatch[1]})`,
                }}
              >
                <p className="ff-display text-xl font-bold text-white drop-shadow-md sm:text-2xl">
                  {preset.name.split(" ")[0]}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  {preset.category}
                  {!preset.free ? " · Pro" : ""}
                </p>
                <p className="mt-1 font-medium">{preset.name}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Pricing teaser */}
      <section id="pricing-teaser" className="ff-section border-t border-border">
        <p className="ff-kicker">Free versus Pro</p>
        <h2 className="text-3xl md:text-5xl">Start free. Go Pro when you need more.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-border p-6">
            <h3 className="text-xl font-semibold">Free</h3>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>Text Behind Image core editor</li>
              <li>Remove Background + transparent preview</li>
              <li>Core presets & standard export</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-forest p-6">
            <h3 className="text-xl font-semibold">Pro</h3>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>Advanced mask refinement</li>
              <li>Premium styles & HD / PDF export</li>
              <li>Customer portal billing via Dodo</li>
            </ul>
            <Button asChild className="mt-6 min-h-11 w-full rounded-full sm:w-auto">
              <Link href="/pricing">See plans</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="ff-section border-t border-border">
        <p className="ff-kicker">FAQ</p>
        <h2 className="text-3xl md:text-4xl">Quick answers</h2>
        <div className="mt-8 space-y-4">
          {faqs.map((item) => (
            <div key={item.q} className="rounded-2xl border border-border p-5">
              <h3 className="font-semibold">{item.q}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="ff-section border-t border-border !py-16 text-center">
        <h2 className="text-3xl md:text-5xl">Ready when you are.</h2>
        <p className="mx-auto mt-3 max-w-lg text-muted-foreground">
          Open either tool on your phone or desktop — same engines, calmer
          controls.
        </p>
        <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <Button asChild size="lg" className="min-h-12 rounded-full px-8">
            <Link href="/studio">Text Behind Image</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="min-h-12 rounded-full px-8"
          >
            <Link href="/remove-background">Remove Background</Link>
          </Button>
        </div>
      </section>

      <section className="ff-section border-t border-border !pt-8">
        <AdSenseSlot placement="landing" className="mx-auto max-w-3xl" />
      </section>

      <BrandSignature />

      <footer className="border-t border-border px-5 py-10 text-sm text-muted-foreground md:px-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} Fayframe — text behind image &amp;
            background remover.
          </p>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <Link href="/studio">Text Behind</Link>
            <Link href="/remove-background">Remove BG</Link>
            <Link href="/advertise">Advertise</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/account">Account</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
