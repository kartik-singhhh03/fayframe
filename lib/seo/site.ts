/** Canonical production site configuration for SEO. */

import type { Metadata } from "next";
import { getAppBaseUrl } from "@/lib/app-base-url";

/** Public site origin — same source of truth as email absolute URLs. */
export function getSiteUrl() {
  return getAppBaseUrl();
}

export const SITE_NAME = "Fayframe";
export const DEFAULT_LOCALE = "en";
export const OG_LOCALE = "en_US";

/** Absolute logo URL for Organization JSON-LD (public asset). */
export function getOrganizationLogoUrl() {
  return `${getSiteUrl()}/brand/logo/logo-horizontal.png`;
}

export type PublicRoute = {
  path: string;
  title: string;
  description: string;
  /** Static content revision for sitemap lastModified (YYYY-MM-DD) */
  updated: string;
  /** Sitemap priority hint */
  priority?: number;
};

/**
 * Indexable marketing / product / legal URLs only.
 * Do not list studio, account, admin, API, auth, or payment deep-links.
 */
export const PUBLIC_ROUTES: PublicRoute[] = [
  {
    path: "/",
    title: "Fayframe — Text Behind Image & Free Background Remover",
    description:
      "Put bold text behind anyone and wipe backgrounds clean — free online. On-device cutouts, editable typography, transparent PNG/WebP export.",
    updated: "2026-12-05",
    priority: 1,
  },
  {
    path: "/text-behind-image",
    title: "Text Behind Image Editor — Free online typography photo tool",
    description:
      "Put text behind a person in a photo. On-device subject separation, editable typography, live preview, and export. No account required for the core workflow.",
    updated: "2026-12-05",
    priority: 0.9,
  },
  {
    path: "/remove-background",
    title: "Free Background Remover Online — Transparent PNG",
    description:
      "Remove image backgrounds online with Fayframe. Separate people and objects, preview transparent backgrounds, refine edges and download PNG or WebP images.",
    updated: "2026-12-05",
    priority: 0.9,
  },
  {
    path: "/transparent-background",
    title: "Transparent Background Maker — Free PNG & WebP cutouts",
    description:
      "Create a transparent background from a photo in your browser. Learn when to use PNG or WebP alpha, then open Fayframe’s free background remover.",
    updated: "2026-12-05",
    priority: 0.75,
  },
  {
    path: "/pricing",
    title: "Fayframe Pricing — Free tools and Pro plans",
    description:
      "Use Text Behind Image and Remove Background for free. Pro unlocks advanced mask refinement, premium styles, PDF and HD export.",
    updated: "2026-12-05",
    priority: 0.8,
  },
  {
    path: "/about",
    title: "About Fayframe",
    description:
      "Fayframe builds focused creative tools: text behind image and background removal that run on-device in your browser.",
    updated: "2026-12-05",
    priority: 0.5,
  },
  {
    path: "/contact",
    title: "Contact Fayframe",
    description: "Contact Fayframe for product, billing, and privacy questions.",
    updated: "2026-12-05",
    priority: 0.5,
  },
  {
    path: "/privacy",
    title: "Privacy Policy — Fayframe",
    description:
      "How Fayframe handles authentication, subscriptions, analytics, and on-device image processing.",
    updated: "2026-12-05",
    priority: 0.4,
  },
  {
    path: "/terms",
    title: "Terms of Use — Fayframe",
    description:
      "Terms for using Fayframe’s text behind image and background remover tools.",
    updated: "2026-12-05",
    priority: 0.4,
  },
  {
    path: "/how-to-use-text-behind-image",
    title: "How to put text behind a person in a photo",
    description:
      "Step-by-step guide: upload a photo, separate the subject, place typography behind it, and export your design with Fayframe.",
    updated: "2026-12-05",
    priority: 0.7,
  },
  {
    path: "/how-to-remove-background",
    title: "How to remove a background from an image",
    description:
      "Step-by-step: make a transparent PNG, refine hair and edges, and choose PNG, WebP, or JPEG export with Fayframe.",
    updated: "2026-12-05",
    priority: 0.7,
  },
  {
    path: "/advertise",
    title: "Advertise on Fayframe — sponsorship frames",
    description:
      "Sponsor Fayframe with a numbered homepage frame. Manual review, secure billing after approval, and transparent pricing for brands.",
    updated: "2026-12-05",
    priority: 0.6,
  },
  {
    path: "/advertise/terms",
    title: "Sponsorship terms — Fayframe",
    description:
      "Terms for Fayframe homepage sponsorship frames: review, payment after approval, renewals, and advertiser responsibilities.",
    updated: "2026-12-05",
    priority: 0.3,
  },
  {
    path: "/advertise/refund-policy",
    title: "Sponsorship refund policy — Fayframe",
    description:
      "Refund policy for Fayframe sponsorship placements billed after manual approval.",
    updated: "2026-12-05",
    priority: 0.3,
  },
];

/** Prefixes that must never be indexed or listed in the sitemap. */
export const NOINDEX_PREFIXES = [
  "/studio",
  "/app",
  "/account",
  "/dashboard",
  "/admin",
  "/api",
  "/auth",
  "/advertise/status",
  "/advertise/pay",
  "/go/",
];

export function isNoindexPath(pathname: string): boolean {
  const p = pathname.split("?")[0] || "/";
  return NOINDEX_PREFIXES.some(
    (prefix) => p === prefix || p.startsWith(`${prefix}/`) || p.startsWith(prefix)
  );
}

export function absoluteUrl(path = "/"): string {
  const site = getSiteUrl();
  if (!path || path === "/") return site;
  return `${site}${path.startsWith("/") ? path : `/${path}`}`;
}

export function findPublicRoute(path: string): PublicRoute | undefined {
  return PUBLIC_ROUTES.find((r) => r.path === path);
}

/** Shared metadata builder for public indexable pages. */
export function buildPageMetadata(path: string, overrides?: Partial<Metadata>): Metadata {
  const route = findPublicRoute(path);
  const title = (overrides?.title as string) || route?.title || SITE_NAME;
  const description =
    (overrides?.description as string) ||
    route?.description ||
    `${SITE_NAME} creative tools`;
  const url = absoluteUrl(path);

  return {
    title,
    description,
    alternates: { canonical: url },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
      },
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      locale: OG_LOCALE,
      title,
      description,
      url,
      images: [
        {
          url: "/og-image.png",
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — Make every frame stand out`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og-image.png"],
    },
    ...overrides,
  };
}
