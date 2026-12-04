/** Canonical production site configuration for SEO. */

import { getAppBaseUrl } from "@/lib/app-base-url";

/** Public site origin — same source of truth as email absolute URLs. */
export function getSiteUrl() {
  return getAppBaseUrl();
}

export const SITE_NAME = "Fayframe";

export const PUBLIC_ROUTES: {
  path: string;
  title: string;
  description: string;
  /** Static content revision for sitemap lastModified */
  updated: string;
}[] = [
  {
    path: "/",
    title: "Fayframe — Text Behind Image & Free Background Remover",
    description:
      "Put bold text behind anyone and wipe backgrounds clean — free online. On-device cutouts, editable typography, transparent PNG/WebP export.",
    updated: "2026-12-04",
  },
  {
    path: "/text-behind-image",
    title: "Text Behind Image Editor — Free online typography photo tool",
    description:
      "Put text behind a person in a photo. On-device subject separation, editable typography, live preview, and export. No account required for the core workflow.",
    updated: "2026-12-04",
  },
  {
    path: "/remove-background",
    title: "Free Background Remover Online — Transparent PNG",
    description:
      "Remove image backgrounds online with Fayframe. Separate people and objects, preview transparent backgrounds, refine edges and download PNG or WebP images.",
    updated: "2026-12-04",
  },
  {
    path: "/pricing",
    title: "Fayframe Pricing — Free tools and Pro plans",
    description:
      "Use Text Behind Image and Remove Background for free. Pro unlocks advanced mask refinement, premium styles, PDF and HD export. Billed via Dodo Payments.",
    updated: "2026-12-04",
  },
  {
    path: "/about",
    title: "About Fayframe",
    description:
      "Fayframe builds focused creative tools: text behind image and background removal that run on-device in your browser.",
    updated: "2026-12-04",
  },
  {
    path: "/contact",
    title: "Contact Fayframe",
    description: "Contact Fayframe for product, billing, and privacy questions.",
    updated: "2026-12-04",
  },
  {
    path: "/privacy",
    title: "Privacy Policy — Fayframe",
    description:
      "How Fayframe handles authentication, subscriptions, analytics, and on-device image processing.",
    updated: "2026-12-04",
  },
  {
    path: "/terms",
    title: "Terms of Use — Fayframe",
    description: "Terms for using Fayframe’s text behind image and background remover tools.",
    updated: "2026-12-04",
  },
  {
    path: "/how-to-use-text-behind-image",
    title: "How to put text behind a person in a photo",
    description:
      "Step-by-step guide: upload a photo, separate the subject, place typography behind it, and export your design with Fayframe.",
    updated: "2026-12-04",
  },
  {
    path: "/how-to-remove-background",
    title: "How to remove a background from an image",
    description:
      "Step-by-step: make a transparent PNG, refine hair and edges, and choose PNG, WebP, or JPEG export with Fayframe.",
    updated: "2026-12-04",
  },
  {
    path: "/advertise",
    title: "Advertise on Fayframe — sponsorship frames",
    description:
      "Sponsor Fayframe with a numbered homepage frame. Manual review, Dodo Payments billing, and transparent pricing for brands.",
    updated: "2026-12-04",
  },
];

export const NOINDEX_PREFIXES = [
  "/studio",
  "/app",
  "/account",
  "/dashboard",
  "/admin",
  "/api",
  "/auth",
  "/advertise/status",
];
