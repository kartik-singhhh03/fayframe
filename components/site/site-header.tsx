"use client";

import Link from "next/link";
import { useUser } from "@/hooks/useUser";
import { Button } from "@/components/ui/button";
import { ModeToggle } from "@/components/mode-toggle";

export default function SiteHeader() {
  const { user } = useUser();

  return (
    <header className="ff-header">
      <Link href="/" className="ff-brand">
        <span className="ff-brand-mark" aria-hidden />
        Fayframe
      </Link>
      <nav className="ff-nav">
        <Link href="/#studios">Studios</Link>
        <Link href="/pricing">Pricing</Link>
        <Link href="/studio">Open studio</Link>
      </nav>
      <div className="ff-header-actions">
        <ModeToggle />
        {user ? (
          <Button asChild size="sm">
            <Link href="/account">Account</Link>
          </Button>
        ) : (
          <Button asChild size="sm" variant="secondary">
            <Link href="/studio">Sign in</Link>
          </Button>
        )}
      </div>
    </header>
  );
}
