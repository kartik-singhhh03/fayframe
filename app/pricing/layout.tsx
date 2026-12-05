import type { Metadata } from "next";
import { buildPageMetadata } from "@/lib/seo/site";

export const metadata: Metadata = buildPageMetadata("/pricing");

export default function PricingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
