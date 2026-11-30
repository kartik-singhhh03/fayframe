"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import SiteHeader from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import AdSenseSlot from "@/components/ads/adsense-slot";
import { POP_OUT_PRESETS, POSTER_TEMPLATES } from "@/constants/templates";

const studios = [
  {
    title: "Pop-Out Studio",
    copy: "Polaroid, phone, paper and magazine breakouts that make subjects leap past the frame.",
    href: "/studio?mode=pop-out",
  },
  {
    title: "Text Behind",
    copy: "Put bold typography behind people and objects with one on-device cutout.",
    href: "/studio?mode=text-behind",
  },
  {
    title: "Poster Studio",
    copy: "Sports, birthday, fashion, social and YouTube-ready templates from a single photo.",
    href: "/studio?mode=poster",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />

      <section className="ff-hero">
        <motion.p
          className="ff-kicker"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          Fayframe creative studio
        </motion.p>
        <motion.h1
          className="ff-hero-title"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.05 }}
        >
          Make your photos
          <br />
          <span style={{ color: "var(--ff-ember)" }}>break the frame.</span>
        </motion.h1>
        <motion.p
          className="ff-hero-copy"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.12 }}
        >
          Upload once. Design across Pop-Out, Text Behind, and Poster Studio —
          then export social-ready graphics without leaving the browser.
        </motion.p>
        <motion.div
          className="ff-cta-row"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.18 }}
        >
          <Button asChild size="lg" className="rounded-full px-7">
            <Link href="/studio">Open the studio</Link>
          </Button>
          <Button asChild size="lg" variant="outline" className="rounded-full px-7">
            <Link href="/pricing">See pricing</Link>
          </Button>
        </motion.div>

        <motion.div
          className="ff-frame-stage mt-14"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.22 }}
          aria-hidden
        >
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_40%,rgba(255,77,46,0.25),transparent_45%),linear-gradient(160deg,#161616,#050505)]" />
          <div className="absolute bottom-8 left-8 right-8 text-white/90">
            <p className="ff-display text-3xl md:text-5xl">POP / TYPE / POST</p>
            <p className="mt-2 text-sm text-white/60">
              One cutout. Three studios. Unlimited frame breaks.
            </p>
          </div>
        </motion.div>
      </section>

      <section id="studios" className="ff-section">
        <p className="ff-kicker">Three studios</p>
        <h2 className="text-3xl md:text-5xl">Built for the moment after upload.</h2>
        <div className="ff-studio-grid">
          {studios.map((studio) => (
            <Link key={studio.title} href={studio.href} className="ff-studio-card">
              <h3 className="text-xl font-semibold">{studio.title}</h3>
              <p className="mt-3 text-sm text-muted-foreground">{studio.copy}</p>
              <p className="mt-6 text-sm font-medium text-[color:var(--ff-ember)]">
                Enter studio →
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="ff-section border-t border-border">
        <p className="ff-kicker">Pop-Out presets</p>
        <h2 className="text-3xl md:text-4xl">Frames that refuse to stay flat.</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {POP_OUT_PRESETS.map((preset) => (
            <div key={preset.id} className="rounded-2xl border border-border p-5">
              <h3 className="font-semibold">{preset.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{preset.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="ff-section border-t border-border">
        <p className="ff-kicker">Poster templates</p>
        <h2 className="text-3xl md:text-4xl">Ship the graphic, not a blank canvas.</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {POSTER_TEMPLATES.map((template) => (
            <div
              key={template.id}
              className="rounded-2xl border border-border p-5"
              style={{ background: `linear-gradient(160deg, ${template.background}, #050505)` }}
            >
              <p className="text-xs uppercase tracking-[0.18em]" style={{ color: template.accent }}>
                {template.category}
              </p>
              <h3 className="mt-3 text-2xl font-semibold text-white">{template.name}</h3>
              <p className="mt-2 text-sm text-white/65">{template.exportLabel}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="ff-section border-t border-border">
        <AdSenseSlot placement="landing" className="mx-auto max-w-3xl" />
      </section>

      <footer className="border-t border-border px-5 py-10 text-sm text-muted-foreground md:px-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} Fayframe — make your photos break the frame.</p>
          <div className="flex gap-4">
            <Link href="/pricing">Pricing</Link>
            <Link href="/studio">Studio</Link>
            <Link href="/account">Account</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
