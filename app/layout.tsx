import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import localFont from "next/font/local";
import "./globals.css";
import SupabaseProvider from "@/providers/SupabaseProvider";
import UserProvider from "@/providers/UserProvider";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import AdSenseScript from "@/components/ads/adsense-script";
import AnalyticsShell from "@/components/analytics/analytics-shell";
import ConsentModeBootstrap from "@/components/analytics/consent-mode-bootstrap";
import { getAdSenseConfig } from "@/lib/ads/adsense-config";
import { getSiteUrl, SITE_NAME } from "@/lib/seo/site";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/json-ld";

/**
 * Self-hosted OFL fonts (no next/font/google network fetch at build time).
 * Sources: https://github.com/google/fonts (ofl/syne, ofl/figtree)
 */
const display = localFont({
  src: [
    {
      path: "../public/fonts/syne/Syne-Variable.ttf",
      weight: "400 800",
      style: "normal",
    },
  ],
  variable: "--font-ff-display",
  display: "swap",
});

const body = localFont({
  src: [
    {
      path: "../public/fonts/figtree/Figtree-Variable.ttf",
      weight: "300 900",
      style: "normal",
    },
  ],
  variable: "--font-ff-body",
  display: "swap",
});

const site = getSiteUrl();
const adsense = getAdSenseConfig();

export const metadata: Metadata = {
  metadataBase: new URL(site),
  // Public default. Private layouts (/studio, /account, /advertise/pay) override to noindex.
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
    },
  },
  title: {
    default: `${SITE_NAME} — Text Behind Image & Free Background Remover`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Put bold text behind anyone and wipe backgrounds clean — free online. On-device cutouts, editable typography, transparent PNG/WebP export.",
  applicationName: SITE_NAME,
  alternates: {
    canonical: site,
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    url: site,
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
    images: ["/og-image.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/icons/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/icons/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    other: [
      {
        rel: "mask-icon",
        url: "/brand/logo/logo-symbol.svg",
      },
    ],
  },
  manifest: "/manifest.webmanifest",

  // Site verification only — does not enable ad serving.
  ...(adsense.canVerifySite && adsense.account
    ? {
        other: {
          "google-adsense-account": adsense.account,
        },
      }
    : {}),
};

export const viewport: Viewport = {
  themeColor: "#FAF9F5",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${display.variable} ${body.variable}`}>
        {/* beforeInteractive: Consent Mode default before any Google config */}
        <ConsentModeBootstrap />
        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
        <SupabaseProvider>
          <UserProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="light"
              forcedTheme="light"
              enableSystem={false}
              disableTransitionOnChange
            >
              <AnalyticsShell>
                <AdSenseScript />
                {children}
                <Analytics />
                <SpeedInsights />
                <Toaster />
              </AnalyticsShell>
            </ThemeProvider>
          </UserProvider>
        </SupabaseProvider>
      </body>
    </html>
  );
}
