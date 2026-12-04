import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/billing/entitlements";
import { z } from "zod";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({
  confirm: z.literal("DELETE"),
});

/**
 * Soft-safe account deletion:
 * - Blocks if user has active sponsorship inventory that needs admin handling.
 * - Clears Pro entitlement flags.
 * - Deletes auth user via service role (cascades profiles).
 */
export async function POST(req: Request) {
  try {
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Type DELETE to confirm account deletion' },
        { status: 400 }
      );
    }

    const admin = createServiceSupabase();
    const userId = session.user.id;

    const { data: activeSponsors } = await admin
      .from("sponsor_applications")
      .select("id, application_status")
      .eq("user_id", userId)
      .in("application_status", [
        "active",
        "pending_review",
        "payment_pending",
        "checkout_pending",
        "held",
        "rejected_refund_pending",
      ]);

    if (activeSponsors && activeSponsors.length > 0) {
      return NextResponse.json(
        {
          error:
            "This account has an open sponsorship application. Resolve or contact support before deleting.",
        },
        { status: 409 }
      );
    }

    await admin
      .from("profiles")
      .update({
        paid: false,
        subscription_status: "cancelled",
        cancel_at_period_end: false,
      })
      .eq("id", userId);

    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) {
      return NextResponse.json(
        {
          error:
            "Could not delete auth user. Cancel any Pro subscription in Manage billing, then retry or contact support.",
          detail: error.message,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Deletion failed" },
      { status: 500 }
    );
  }
}
