import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDodoClient } from "@/lib/billing/dodo";
import { isSponsorAdmin } from "@/lib/sponsors/admin";
import { adminNotifyEmails, sendSponsorMail } from "@/lib/sponsors/mail";
import {
  auditAdmin,
  serviceDb,
  transitionApplication,
} from "@/lib/sponsors/service";

export const dynamic = "force-dynamic";

async function requireAdmin() {
  const supabase = createRouteHandlerClient({ cookies });
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.user || !isSponsorAdmin(session.user)) {
    return null;
  }
  return session.user;
}

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const db = serviceDb();
  const [{ data: apps }, { data: slots }] = await Promise.all([
    db
      .from("sponsor_applications")
      .select(
        "id,user_id,contact_email,brand_name,tagline,destination_url,logo_private_path,logo_public_url,slot_id,slot_number,additional_notes,currency,recurring_amount_minor,intro_amount_minor,application_status,terms_accepted_at,rights_accepted_at,claims_accepted_at,admin_reviewed_by,admin_reviewed_at,rejection_reason,approved_at,campaign_start,campaign_end,created_at,updated_at,sponsor_subscriptions(*),sponsor_payments(*)"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    db.from("sponsor_slots").select("*").order("slot_number"),
  ]);
  // Never return access_token_hash / plaintext tokens to clients.
  return NextResponse.json({ applications: apps || [], slots: slots || [] });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const action = String(body.action || "");
  const applicationId = String(body.applicationId || "");
  if (!applicationId) {
    return NextResponse.json({ error: "Missing applicationId" }, { status: 400 });
  }

  const db = serviceDb();
  const { data: app } = await db
    .from("sponsor_applications")
    .select("*")
    .eq("id", applicationId)
    .maybeSingle();
  if (!app) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const publicBucket =
    process.env.SPONSOR_STORAGE_BUCKET_PUBLIC || "sponsor-logos-public";
  const privateBucket =
    process.env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private";

  if (action === "approve") {
    if (app.application_status !== "pending_review" && app.application_status !== "paused") {
      return NextResponse.json({ error: "Not pending review" }, { status: 400 });
    }
    // Publish logo to public bucket when possible
    let publicUrl = app.logo_public_url;
    if (app.logo_private_path && !publicUrl) {
      const { data: file } = await db.storage
        .from(privateBucket)
        .download(app.logo_private_path);
      if (file) {
        const bytes = Buffer.from(await file.arrayBuffer());
        const dest = `live/${applicationId}-${Date.now()}`;
        await db.storage.from(publicBucket).upload(dest, bytes, {
          upsert: true,
          contentType: file.type || "image/png",
        });
        const { data: pub } = db.storage.from(publicBucket).getPublicUrl(dest);
        publicUrl = pub.publicUrl;
      }
    }

    const { data: rpc } = await db.rpc("sponsor_activate_approved", {
      p_application_id: applicationId,
      p_admin_id: admin.id,
    });
    if (rpc && (rpc as { ok?: boolean }).ok === false) {
      // Fallback without RPC
      await transitionApplication(applicationId, "active", {
        approved_at: new Date().toISOString(),
        admin_reviewed_by: admin.id,
        admin_reviewed_at: new Date().toISOString(),
        logo_public_url: publicUrl,
        campaign_start: new Date().toISOString(),
      });
      await db
        .from("sponsor_slots")
        .update({
          status: "active",
          current_application_id: applicationId,
          held_until: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", app.slot_id);
    } else if (publicUrl) {
      await db
        .from("sponsor_applications")
        .update({ logo_public_url: publicUrl })
        .eq("id", applicationId);
    }

    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "approve",
    });
    await sendSponsorMail({
      to: app.contact_email,
      subject: "Your Fayframe sponsorship is live",
      text: `Your brand “${app.brand_name}” is approved and live on slot ${String(app.slot_number).padStart(2, "0")}.`,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "reject") {
    const reason = String(body.reason || "").trim();
    if (!reason) {
      return NextResponse.json({ error: "Rejection reason required" }, { status: 400 });
    }
    if (app.application_status !== "pending_review") {
      return NextResponse.json(
        { error: "Only pending_review applications can be rejected" },
        { status: 400 }
      );
    }
    await transitionApplication(applicationId, "rejected_refund_pending", {
      rejection_reason: reason,
      admin_reviewed_by: admin.id,
      admin_reviewed_at: new Date().toISOString(),
    });
    await db
      .from("sponsor_slots")
      .update({
        status: "available",
        current_application_id: null,
        held_until: null,
        updated_at: new Date().toISOString(),
      })
      .eq("current_application_id", applicationId);

    // Refund + cancel subscription best-effort (skip if refund already requested)
    const { data: pay } = await db
      .from("sponsor_payments")
      .select("*")
      .eq("application_id", applicationId)
      .eq("payment_status", "succeeded")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { data: sub } = await db
      .from("sponsor_subscriptions")
      .select("*")
      .eq("application_id", applicationId)
      .maybeSingle();

    let refundOk = false;
    try {
      const client = getDodoClient();
      if (
        pay?.dodo_payment_id &&
        !pay.refund_id &&
        pay.refund_status !== "pending" &&
        pay.refund_status !== "succeeded"
      ) {
        const anyClient = client as unknown as {
          refunds?: { create: (a: object) => Promise<{ refund_id?: string }> };
        };
        if (anyClient.refunds?.create) {
          const refund = await anyClient.refunds.create({
            payment_id: pay.dodo_payment_id,
          });
          await db
            .from("sponsor_payments")
            .update({
              refund_id: refund.refund_id || null,
              refund_status: "pending",
            })
            .eq("id", pay.id);
          refundOk = true;
        }
      } else if (pay?.refund_status === "pending" || pay?.refund_status === "succeeded") {
        refundOk = true; // already requested — do not double-refund
      }
      if (sub?.dodo_subscription_id) {
        const anyClient = client as unknown as {
          subscriptions?: { update?: Function };
        };
        await anyClient.subscriptions?.update?.(sub.dodo_subscription_id, {
          cancel_at_next_billing_date: true,
        });
      }
    } catch (e) {
      console.error("reject refund/cancel", e);
      const admins = adminNotifyEmails();
      if (admins.length) {
        await sendSponsorMail({
          to: admins,
          subject: "Sponsor reject — refund needs attention",
          text: `Application ${applicationId}. ${e instanceof Error ? e.message : ""}`,
        });
      }
    }

    if (refundOk) {
      // webhook will flip to rejected_refunded; optimistic mark if sync refund
    }

    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "reject",
      reason,
    });
    await sendSponsorMail({
      to: app.contact_email,
      subject: "Fayframe sponsorship application update",
      text: `Your sponsorship application was not approved.\nReason: ${reason}\nIf you were charged, a refund of the initial payment is being processed.`,
    });
    return NextResponse.json({ ok: true, refundStarted: refundOk });
  }

  if (action === "pause") {
    await transitionApplication(applicationId, "paused");
    await db
      .from("sponsor_slots")
      .update({ status: "paused", updated_at: new Date().toISOString() })
      .eq("current_application_id", applicationId);
    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "pause",
    });
    return NextResponse.json({ ok: true });
  }

  if (action === "resume") {
    await transitionApplication(applicationId, "active");
    await db
      .from("sponsor_slots")
      .update({ status: "active", updated_at: new Date().toISOString() })
      .eq("current_application_id", applicationId);
    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "resume",
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
