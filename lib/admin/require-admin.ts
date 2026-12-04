import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { isSponsorAdmin } from "@/lib/sponsors/admin";

/** Shared server-side admin gate (SPONSOR_ADMIN_EMAILS allowlist). */
export async function requireSponsorAdmin(): Promise<User | null> {
  const supabase = createRouteHandlerClient({ cookies });
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user || !isSponsorAdmin(session.user)) return null;
  return session.user;
}
