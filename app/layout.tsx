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
import { getSiteUrl, SITE_NAME } from "@/lib/seo/site";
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

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: `${SITE_NAME} — Text Behind Image & Free Background Remover`,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Put bold text behind anyone and wipe backgrounds clean — free online. On-device cutouts, editable typography, transparent PNG/WebP export.",
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
  },
  icons: {
    icon: "/favicon.ico",
  },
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
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "Organization",
            name: SITE_NAME,
            url: site,
          }}
        />
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: SITE_NAME,
            url: site,
          }}
        />
        <SupabaseProvider>
          <UserProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="light"
              forcedTheme="light"
              enableSystem={false}
              disableTransitionOnChange
            >
              <AdSenseScript />
              {children}
              <Analytics />
              <SpeedInsights />
              <Toaster />
            </ThemeProvider>
          </UserProvider>
        </SupabaseProvider>
      </body>
    </html>
  );
}
