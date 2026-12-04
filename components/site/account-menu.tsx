"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import { useUser } from "@/hooks/useUser";
import { Button } from "@/components/ui/button";
import {
  displayNameFromUser,
  initialsFromName,
  avatarFromUser,
} from "@/lib/account/profile";
import { profileIsPro } from "@/lib/billing/features";

export default function AccountMenu() {
  const { user, userDetails } = useUser();
  const supabase = useSupabaseClient();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) {
    return (
      <Button
        asChild
        size="sm"
        variant="outline"
        className="ff-header-cta hidden min-h-11 md:inline-flex"
      >
        <Link href="/account">Sign in</Link>
      </Button>
    );
  }

  const name =
    userDetails?.full_name || displayNameFromUser(user) || "Account";
  const avatar = userDetails?.avatar_url || avatarFromUser(user);
  const initials = initialsFromName(name);
  const isPro = userDetails ? profileIsPro(userDetails) : false;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className="ff-header-cta inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-forest"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-surface-sage text-xs font-semibold">
          {avatar ? (
            <Image
              src={avatar}
              alt=""
              width={32}
              height={32}
              className="h-full w-full object-cover"
              unoptimized
            />
          ) : (
            initials
          )}
        </span>
        <span className="hidden max-w-[7rem] truncate sm:inline">{name}</span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-56 rounded-2xl border border-border bg-surface p-2 shadow-lg"
        >
          <p className="px-3 py-2 text-xs text-muted-foreground">
            {isPro ? "Fayframe Pro" : "Fayframe Free"}
          </p>
          <Link
            href="/account"
            role="menuitem"
            className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium"
            onClick={() => setOpen(false)}
          >
            Account
          </Link>
          <Link
            href="/pricing"
            role="menuitem"
            className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium"
            onClick={() => setOpen(false)}
          >
            {isPro ? "View plan" : "Get Pro"}
          </Link>
          <Link
            href="/account/sponsorships"
            role="menuitem"
            className="flex min-h-11 items-center rounded-xl px-3 text-sm font-medium"
            onClick={() => setOpen(false)}
          >
            Sponsorships
          </Link>
          <button
            type="button"
            role="menuitem"
            className="flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm font-medium"
            onClick={async () => {
              setOpen(false);
              await supabase.auth.signOut();
              router.push("/");
              router.refresh();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
