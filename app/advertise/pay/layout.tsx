import type { Metadata } from "next";

/** Payment deep-link — never index. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Sponsorship payment",
};

export default function AdvertisePayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
