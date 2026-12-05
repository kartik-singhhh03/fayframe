import type { Metadata } from "next";

/** Payment deep-link — never index. */
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
  title: "Sponsorship payment",
};

export default function AdvertisePayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
