import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Syne, Figtree } from "next/font/google";
import "./globals.css";
import SupabaseProvider from "@/providers/SupabaseProvider";
import UserProvider from "@/providers/UserProvider";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import AdSenseScript from "@/components/ads/adsense-script";

const display = Syne({
  subsets: ["latin"],
  variable: "--font-ff-display",
  weight: ["500", "600", "700", "800"],
});

const body = Figtree({
  subsets: ["latin"],
  variable: "--font-ff-body",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Fayframe — Text behind image editor | Make your photos stand out",
  description:
    "Put text behind a photo in seconds. Upload a picture, customize typography behind the subject, and export professional designs. Text behind image, text behind person, typography photo editor.",
  keywords: [
    "text behind image",
    "text behind photo",
    "text behind person",
    "add text behind a picture",
    "typography photo editor",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${display.variable} ${body.variable}`}>
        <SupabaseProvider>
          <UserProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="dark"
              enableSystem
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
