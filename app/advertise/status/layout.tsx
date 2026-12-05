import type { Metadata } from "next";

/** Guest sponsorship status — private workflow, not a search landing. */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AdvertiseStatusLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
