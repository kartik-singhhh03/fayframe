import type { Metadata } from "next";

/**
 * Editor is a product surface, not a marketing landing.
 * noindex keeps /studio out of search; follow allows link equity to public pages.
 */
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: true,
    nocache: true,
    googleBot: { index: false, follow: true, noimageindex: true },
  },
  title: "Studio",
};

export default function StudioLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
