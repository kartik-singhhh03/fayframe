"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useUser } from "@/hooks/useUser";
import { Button } from "@/components/ui/button";
import ToolSwitcher from "@/components/site/tool-switcher";
import AccountMenu from "@/components/site/account-menu";
import BrandLogo from "@/components/site/brand-logo";
import PromoBanner from "@/components/promo/promo-banner";

const LINKS = [
  { href: "/studio", label: "Text Behind Image" },
  { href: "/remove-background", label: "Remove Background" },
  { href: "/pricing", label: "Get Pro" },
  { href: "/advertise", label: "Advertise" },
  { href: "/how-to-use-text-behind-image", label: "How to use" },
] as const;

const SCROLL_THRESHOLD = 24;

export default function SiteHeader() {
  const { user } = useUser();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > SCROLL_THRESHOLD);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <PromoBanner />
      <header
        className={`ff-header-shell${scrolled || open ? " is-scrolled" : ""}`}
      >
        <div className="ff-header">
          <Link
            href="/"
            className="ff-brand"
            aria-label="Fayframe home"
            onClick={() => setOpen(false)}
          >
            <BrandLogo variant="auto" size="md" />
          </Link>
          <nav className="ff-nav" aria-label="Primary">
            <Link href="/studio">Text Behind</Link>
            <Link href="/remove-background">Remove BG</Link>
            <Link href="/pricing">Get Pro</Link>
          </nav>
          <div className="ff-header-actions">
            <Button
              asChild
              size="sm"
              className="ff-header-cta min-h-11 hidden sm:inline-flex"
            >
              <Link href="/pricing">Get Pro</Link>
            </Button>
            <AccountMenu />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="ff-header-menu h-11 w-11 md:hidden"
              aria-expanded={open}
              aria-controls="mobile-site-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>

          {open && (
            <div id="mobile-site-nav" className="ff-header-mobile md:hidden">
              <ToolSwitcher className="mb-4 w-full justify-stretch [&>a]:flex-1" />
              <ul className="flex flex-col gap-1">
                {LINKS.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="flex min-h-12 items-center rounded-xl px-3 text-base font-medium"
                      onClick={() => setOpen(false)}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    href="/account"
                    className="flex min-h-12 items-center rounded-xl px-3 text-base font-medium opacity-80"
                    onClick={() => setOpen(false)}
                  >
                    {user ? "Account" : "Sign in"}
                  </Link>
                </li>
                {user ? (
                  <li>
                    <Link
                      href="/account/sponsorships"
                      className="flex min-h-12 items-center rounded-xl px-3 text-base font-medium opacity-80"
                      onClick={() => setOpen(false)}
                    >
                      Sponsorships
                    </Link>
                  </li>
                ) : null}
              </ul>
            </div>
          )}
        </div>
      </header>
      {/* Reserves space under the fixed header so page content isn't covered */}
      <div className="ff-header-offset" aria-hidden />
    </>
  );
}
