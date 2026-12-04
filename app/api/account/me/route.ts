import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/billing/entitlements";
import {
  avatarFromUser,
  displayNameFromUser,
  ensureProfileRow,
  normalizeProfile,
  providerFromUser,
} from "@/lib/account/profile";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    let result = await ensureProfileRow(supabase, session.user);

    // Missing insert policy / race: create via service role once
    if (!result.profile) {
      try {
        const admin = createServiceSupabase();
        const { error } = await admin.from("profiles").upsert(
          {
            id: session.user.id,
            email: session.user.email || null,
            full_name: displayNameFromUser(session.user),
            avatar_url: avatarFromUser(session.user) || null,
          },
          { onConflict: "id", ignoreDuplicates: true }
        );
        if (error && !/duplicate/i.test(error.message)) {
          return NextResponse.json(
            { error: "Could not initialize profile", detail: error.message },
            { status: 500 }
          );
        }
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", session.user.id)
          .maybeSingle();
        if (data) {
          result = {
            profile: normalizeProfile(data as Record<string, unknown>, session.user),
          };
        }
      } catch {
        return NextResponse.json(
          {
            error:
              "Profile could not be loaded. Check Supabase credentials and profiles RLS.",
          },
          { status: 503 }
        );
      }
    }

    if (!result.profile) {
      return NextResponse.json(
        { error: result.error || "Profile could not be loaded" },
        { status: 404 }
      );
    }

    const { getCheckoutReadiness } = await import(
      "@/lib/billing/checkout-readiness"
    );
    const readiness = getCheckoutReadiness();

    return NextResponse.json({
      user: {
        id: session.user.id,
        email: session.user.email || null,
        provider: providerFromUser(session.user),
      },
      profile: result.profile,
      liveCheckoutEnabled: readiness.liveProCheckout,
      proCheckoutAvailable: readiness.proCheckoutAvailable,
      environment: readiness.environment,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Account lookup failed" },
      { status: 500 }
    );
  }
}
