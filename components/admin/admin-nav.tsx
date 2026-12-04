"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin/sponsors", label: "Paid Sponsors" },
  { href: "/admin/house-promotions", label: "House Promotions" },
  { href: "/admin/promotions", label: "Promotional Campaigns" },
  { href: "/admin/seasonal", label: "Seasonal Decor" },
  { href: "/admin/live-activity", label: "Live Activity" },
  { href: "/admin/billing-readiness", label: "Billing Readiness" },
] as const;

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav
      className="mb-6 flex flex-wrap gap-2 border-b border-border pb-3"
      aria-label="Admin"
    >
      {LINKS.map((link) => {
        const active = pathname?.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-medium transition",
              active
                ? "bg-forest text-white"
                : "bg-surface text-forest hover:bg-surface-sage"
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
