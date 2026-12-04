import type { User } from "@supabase/supabase-js";

/** Server-side admin allowlist — never trust a client isAdmin flag. */
export function getSponsorAdminEmails(): string[] {
  const raw = process.env.SPONSOR_ADMIN_EMAILS || "";
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isSponsorAdmin(user: User | null | undefined) {
  if (!user?.email) return false;
  const allow = getSponsorAdminEmails();
  if (allow.length === 0) return false;
  return allow.includes(user.email.toLowerCase());
}
