"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import AdSenseSlot from "@/components/ads/adsense-slot";
import { TEXT_BEHIND_PRESETS } from "@/constants/text-behind-presets";

const steps = [
  {
    n: "01",
    title: "Upload your photo",
    copy: "Drop in a portrait, athlete shot, or creator still. Processing stays on your device.",
  },
  {
    n: "02",
    title: "Subject detected",
    copy: "We separate the foreground automatically so type can sit in true depth.",
  },
  {
    n: "03",
    title: "Add typography",
    copy: "Place bold headlines behind you — then tune font, colour, spacing and effects.",
  },
  {
    n: "04",
    title: "Download",
    copy: "Export a crisp PNG ready for social, covers, thumbnails and campaigns.",
  },
];

const useCases = [
  { title: "Sports", copy: "Jersey energy and match-day graphics." },
  { title: "Fashion", copy: "Editorial mastheads over clean portraits." },
  { title: "Portraits", copy: "Personal branding that feels intentional." },
  { title: "Music", copy: "Single art and tour posters with stacked type." },
  { title: "Creators", copy: "Thumbnails and channel art that pop." },
  { title: "Social", copy: "Feed-ready compositions in seconds." },
];

const faqs = [
  {
    q: "Do I need design skills?",
    a: "No. Upload a photo, pick a style preset, tweak the words, and export.",
  },
  {
    q: "Where does processing happen?",
    a: "Subject separation runs on-device in your browser. Your photo is not sent to a paid AI API for cutout.",
  },
  {
    q: "Is Text Behind free?",
    a: "Yes — basic Text Behind, free fonts and standard export are available. Pro unlocks premium styles, advanced effects and HD exports.",
  },
  {
    q: "What about Pop-Out and Poster?",
    a: "They remain as secondary tools in the studio. Fayframe’s core identity is Text Behind Image.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />

      {/* 1. Hero */}
      <section className="ff-hero !min-h-[92vh] !max-w-7xl">
        <motion.p
          className="ff-kicker"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
        >
          Text Behind Image editor
        </motion.p>
        <motion.h1
          className="ff-hero-title max-w-5xl"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
        >
          Make your photos
          <br />
          stand out.{" "}
          <span style={{ color: "var(--ff-ember)" }}>Literally.</span>
        </motion.h1>
        <motion.p
          className="ff-hero-copy max-w-2xl"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          Create stunning photos with bold typography placed naturally behind
          you. Upload, customize and download in seconds.
        </motion.p>
        <motion.div
          className="ff-cta-row"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.16 }}
        >
          <Button asChild size="lg" className="rounded-full px-8">
            <Link href="/studio">Upload photo</Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="rounded-full px-8"
          >
            <Link href="#styles">Explore styles</Link>
          </Button>
        </motion.div>

        <motion.div
          className="mt-14 grid gap-6 lg:grid-cols-[1fr_1.15fr]"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.22 }}
        >
          <div className="ff-demo-card">
            <p className="ff-demo-label">Before</p>
            <div className="ff-demo-frame">
              <Image
                src="/demos/portrait-source.jpg"
                alt="Original portrait before typography"
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 40vw"
                priority
              />
            </div>
          </div>
          <div className="ff-demo-card ff-demo-card-result">
            <p className="ff-demo-label">After — Text Behind</p>
            <div className="ff-demo-frame ff-demo-result">
              <Image
                src="/demos/portrait-source.jpg"
                alt=""
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
              />
              <p className="ff-demo-type" aria-hidden>
                CREATE
              </p>
              <Image
                src="/demos/portrait-cutout.png"
                alt="Portrait with typography behind the subject"
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
                priority
              />
            </div>
          </div>
        </motion.div>
        <p className="mt-3 text-xs text-muted-foreground">
          Demo photo © Michael Dam / Unsplash License —{" "}
          <Link href="/demos/LICENSE.txt" className="underline">
            licence note
          </Link>
          . Cutout generated on-device for this preview.
        </p>
      </section>

      {/* 2. How it works */}
      <section id="how" className="ff-section border-t border-border">
        <p className="ff-kicker">How it works</p>
        <h2 className="text-3xl md:text-5xl">Four steps. One depth effect.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div key={step.n} className="rounded-2xl border border-border p-5">
              <p className="text-xs font-semibold tracking-[0.2em] text-[color:var(--ff-ember)]">
                {step.n}
              </p>
              <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.copy}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Styles */}
      <section id="styles" className="ff-section border-t border-border">
        <p className="ff-kicker">Typography styles</p>
        <h2 className="text-3xl md:text-5xl">Presets that change the composition.</h2>
        <p className="mt-3 max-w-xl text-muted-foreground">
          Each style loads editable text layers — fonts, spacing, shadows and
          outlines — not a flattened poster.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TEXT_BEHIND_PRESETS.map((preset) => (
            <Link
              key={preset.id}
              href={`/studio?preset=${preset.id}`}
              className="group overflow-hidden rounded-2xl border border-border transition hover:border-[color:var(--ff-ember)]"
            >
              <div
                className="relative flex h-36 items-end p-4"
                style={{
                  background: `linear-gradient(145deg, ${preset.swatch[1]}, ${preset.swatch[0]}55 60%, ${preset.swatch[1]})`,
                }}
              >
                <p
                  className="ff-display text-2xl font-bold text-white drop-shadow-md"
                  style={{ letterSpacing: "0.04em" }}
                >
                  {preset.name.split(" ")[0]}
                </p>
              </div>
              <div className="p-4">
                <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  {preset.category}
                  {!preset.free ? " · Pro" : ""}
                </p>
                <p className="mt-1 font-medium">{preset.name}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {preset.description}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 4. Use cases */}
      <section className="ff-section border-t border-border">
        <p className="ff-kicker">Use cases</p>
        <h2 className="text-3xl md:text-5xl">Built for moments that need type.</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {useCases.map((item) => (
            <div key={item.title} className="rounded-2xl border border-border p-5">
              <h3 className="text-lg font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{item.copy}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 5. Features */}
      <section className="ff-section border-t border-border">
        <p className="ff-kicker">Editor</p>
        <h2 className="text-3xl md:text-5xl">Typography-first controls.</h2>
        <ul className="mt-8 grid gap-3 text-sm text-muted-foreground md:grid-cols-2">
          <li className="rounded-xl border border-border bg-card px-4 py-3">
            Multiple editable text layers
          </li>
          <li className="rounded-xl border border-border bg-card px-4 py-3">
            Curated free + Pro font library
          </li>
          <li className="rounded-xl border border-border bg-card px-4 py-3">
            Shadows, outlines and 3D tilt
          </li>
          <li className="rounded-xl border border-border bg-card px-4 py-3">
            Text behind or in front of the subject
          </li>
          <li className="rounded-xl border border-border bg-card px-4 py-3">
            Style presets that stay editable
          </li>
          <li className="rounded-xl border border-border bg-card px-4 py-3">
            Undo / redo and PNG export
          </li>
        </ul>
      </section>

      {/* 6. Free vs Pro */}
      <section id="pricing-teaser" className="ff-section border-t border-border">
        <p className="ff-kicker">Free versus Pro</p>
        <h2 className="text-3xl md:text-5xl">Start free. Go Pro when you need more.</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-border p-6">
            <h3 className="text-xl font-semibold">Free</h3>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>Basic Text Behind</li>
              <li>Curated free fonts</li>
              <li>Core style presets</li>
              <li>Standard PNG export</li>
            </ul>
          </div>
          <div
            className="rounded-2xl border p-6"
            style={{ borderColor: "var(--ff-ember)" }}
          >
            <h3 className="text-xl font-semibold">Pro</h3>
            <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
              <li>Premium styles & fonts</li>
              <li>Advanced effects (tilt, spacing, glow)</li>
              <li>Multiple depth layers</li>
              <li>HD export · no ads on editor</li>
            </ul>
            <Button asChild className="mt-6 rounded-full">
              <Link href="/pricing">See plans</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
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

      {/* Secondary tools — quiet */}
      <section className="ff-section border-t border-border !py-12">
        <p className="text-sm text-muted-foreground">
          Also in the studio (secondary):{" "}
          <Link
            href="/studio?mode=pop-out"
            className="underline-offset-2 hover:underline"
          >
            Pop-Out
          </Link>{" "}
          ·{" "}
          <Link
            href="/studio?mode=poster"
            className="underline-offset-2 hover:underline"
          >
            Poster templates
          </Link>
        </p>
      </section>

      <section className="ff-section border-t border-border !pt-8">
        <AdSenseSlot placement="landing" className="mx-auto max-w-3xl" />
      </section>

      <footer className="border-t border-border px-5 py-10 text-sm text-muted-foreground md:px-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} Fayframe — make your photos stand out.
            Literally.
          </p>
          <div className="flex gap-4">
            <Link href="/pricing">Pricing</Link>
            <Link href="/studio">Editor</Link>
            <Link href="/account">Account</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
