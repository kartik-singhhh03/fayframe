import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isSponsorAdmin } from "@/lib/sponsors/admin";
import {
  buildApprovalPaymentUrl,
  buildGuestExchangeUrl,
  generateSponsorAccessToken,
  hashSponsorAccessToken,
  sponsorTokenExpiryIso,
} from "@/lib/sponsors/access-token";
import { sendSponsorMail, sponsorMailHtml } from "@/lib/sponsors/mail";
import {
  APPROVAL_PAYMENT_DEADLINE_HOURS,
  getSponsorProductId,
  resolveSponsorPricing,
  SPONSOR_PRICING,
} from "@/lib/sponsors/pricing";
import {
  auditAdmin,
  expireUnpaidApprovals,
  serviceDb,
  transitionApplication,
} from "@/lib/sponsors/service";
import type { BillingCountry } from "@/lib/billing/plans";
import {
  validateBrandName,
  validateDestinationUrl,
  validateEmail,
  validateNotes,
  validateTagline,
} from "@/lib/sponsors/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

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

async function signedLogoPreview(
  db: ReturnType<typeof serviceDb>,
  privatePath: string | null
) {
  if (!privatePath) return null;
  const privateBucket =
    process.env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private";
  try {
    const { data } = await db.storage
      .from(privateBucket)
      .createSignedUrl(privatePath, 60 * 30);
    return data?.signedUrl || null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  await expireUnpaidApprovals();

  const db = serviceDb();
  const focusId = new URL(req.url).searchParams.get("application");
  const [{ data: apps }, { data: slots }] = await Promise.all([
    db
      .from("sponsor_applications")
      .select(
        "id,user_id,contact_email,brand_name,tagline,destination_url,logo_private_path,logo_public_url,slot_id,slot_number,additional_notes,currency,recurring_amount_minor,intro_amount_minor,application_status,submission_channel,requested_changes,review_notes,payment_deadline,approved_pricing_snapshot,terms_accepted_at,rights_accepted_at,claims_accepted_at,admin_reviewed_by,admin_reviewed_at,rejection_reason,approved_at,campaign_start,campaign_end,created_at,updated_at,sponsor_subscriptions(*),sponsor_payments(*)"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    db.from("sponsor_slots").select("*").order("slot_number"),
  ]);

  const withPreviews = await Promise.all(
    (apps || []).map(async (app) => ({
      ...app,
      logo_preview_url:
        app.logo_public_url ||
        (await signedLogoPreview(db, app.logo_private_path)),
    }))
  );

  return NextResponse.json({
    applications: withPreviews,
    slots: slots || [],
    focusApplicationId: focusId || null,
  });
}

export async function POST(req: Request) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const action = String(body.action || "");
  const db = serviceDb();

  // ---- Manual email-originated request ----
  if (action === "create_manual") {
    const brandName = String(body.brandName || "");
    const tagline = String(body.tagline || "");
    const destinationUrl = String(body.destinationUrl || "");
    const email = String(body.email || "");
    const notes = body.notes ? String(body.notes) : "";
    const slotNumber = Number(body.slotNumber);
    const logoPrivatePath = String(body.logoPrivatePath || "");
    const country = (body.country === "IN" ? "IN" : "OTHER") as BillingCountry;
    const err =
      validateBrandName(brandName) ||
      validateTagline(tagline) ||
      validateDestinationUrl(destinationUrl) ||
      validateEmail(email) ||
      validateNotes(notes);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
    if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 12) {
      return NextResponse.json({ error: "Select a valid slot" }, { status: 400 });
    }
    const pricing = resolveSponsorPricing(country);
    const rawToken = generateSponsorAccessToken();
    const now = new Date().toISOString();
    const { data: app, error } = await db
      .from("sponsor_applications")
      .insert({
        contact_email: email.trim().toLowerCase(),
        brand_name: brandName.trim(),
        tagline: tagline.trim(),
        destination_url: destinationUrl.trim(),
        logo_private_path: logoPrivatePath || null,
        slot_number: slotNumber,
        additional_notes: notes.trim() || null,
        currency: pricing.currency,
        recurring_amount_minor: pricing.recurringMinor,
        intro_amount_minor: pricing.introMinor,
        application_status: "pending_review",
        submission_channel: "email",
        terms_accepted_at: now,
        rights_accepted_at: now,
        claims_accepted_at: now,
        access_token_hash: hashSponsorAccessToken(rawToken),
        access_token_expires_at: sponsorTokenExpiryIso(),
        review_notes: body.reviewNotes ? String(body.reviewNotes) : "Added manually from email request",
      })
      .select("id")
      .single();
    if (error || !app) {
      return NextResponse.json(
        { error: error?.message || "Could not create request" },
        { status: 500 }
      );
    }
    await auditAdmin({
      adminUserId: admin.id,
      applicationId: app.id,
      action: "create_manual",
    });
    return NextResponse.json({ ok: true, applicationId: app.id });
  }

  const applicationId = String(body.applicationId || "");
  if (!applicationId) {
    return NextResponse.json({ error: "Missing applicationId" }, { status: 400 });
  }

  const { data: app } = await db
    .from("sponsor_applications")
    .select("*")
    .eq("id", applicationId)
    .maybeSingle();
  if (!app) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // ---- Edit before approval ----
  if (action === "edit") {
    if (
      !["pending_review", "changes_requested", "draft"].includes(
        app.application_status
      )
    ) {
      return NextResponse.json(
        { error: "Only pre-approval requests can be edited" },
        { status: 400 }
      );
    }
    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.brandName != null) {
      const e = validateBrandName(String(body.brandName));
      if (e) return NextResponse.json({ error: e }, { status: 400 });
      updates.brand_name = String(body.brandName).trim();
    }
    if (body.tagline != null) {
      const e = validateTagline(String(body.tagline));
      if (e) return NextResponse.json({ error: e }, { status: 400 });
      updates.tagline = String(body.tagline).trim();
    }
    if (body.destinationUrl != null) {
      const e = validateDestinationUrl(String(body.destinationUrl));
      if (e) return NextResponse.json({ error: e }, { status: 400 });
      updates.destination_url = String(body.destinationUrl).trim();
    }
    if (body.notes != null) {
      const e = validateNotes(String(body.notes));
      if (e) return NextResponse.json({ error: e }, { status: 400 });
      updates.additional_notes = String(body.notes).trim() || null;
    }
    if (body.email != null) {
      const e = validateEmail(String(body.email));
      if (e) return NextResponse.json({ error: e }, { status: 400 });
      updates.contact_email = String(body.email).trim().toLowerCase();
    }
    if (body.slotNumber != null) {
      const slotNumber = Number(body.slotNumber);
      if (!Number.isInteger(slotNumber) || slotNumber < 1 || slotNumber > 12) {
        return NextResponse.json({ error: "Invalid slot" }, { status: 400 });
      }
      updates.slot_number = slotNumber;
    }
    if (body.logoPrivatePath) {
      updates.logo_private_path = String(body.logoPrivatePath);
    }
    if (body.reviewNotes != null) {
      updates.review_notes = String(body.reviewNotes);
    }
    if (body.country === "IN" || body.country === "OTHER") {
      const pricing = resolveSponsorPricing(body.country);
      updates.currency = pricing.currency;
      updates.intro_amount_minor = pricing.introMinor;
      updates.recurring_amount_minor = pricing.recurringMinor;
    }
    await db.from("sponsor_applications").update(updates).eq("id", applicationId);
    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "edit",
      meta: updates,
    });
    return NextResponse.json({ ok: true });
  }

  // ---- Approve → reserve 48h + payment link (no publish, no charge) ----
  if (action === "approve") {
    if (
      !["pending_review", "changes_requested"].includes(app.application_status)
    ) {
      return NextResponse.json(
        { error: "Only pending or changes-requested applications can be approved" },
        { status: 400 }
      );
    }

    const productId = getSponsorProductId();
    const pricing =
      app.currency === "INR" ? SPONSOR_PRICING.inr : SPONSOR_PRICING.usd;
    const snapshot = {
      currency: app.currency || pricing.currency,
      intro_amount_minor: app.intro_amount_minor ?? pricing.introMinor,
      recurring_amount_minor: app.recurring_amount_minor ?? pricing.recurringMinor,
      intro_display: pricing.introDisplay,
      recurring_display: pricing.recurringDisplay,
      dodo_product_id: productId,
      approved_at: new Date().toISOString(),
    };

    const { data: rpc } = await db.rpc("sponsor_approve_for_payment", {
      p_application_id: applicationId,
      p_admin_id: admin.id,
      p_deadline_hours: APPROVAL_PAYMENT_DEADLINE_HOURS,
    });

    if (!rpc || (rpc as { ok?: boolean }).ok === false) {
      const err = (rpc as { error?: string })?.error || "approve_failed";
      const message =
        err === "slot_unavailable" || err === "slot_held"
          ? "That slot is already reserved or active. Choose another request or free the slot first."
          : err === "invalid_state"
            ? "Application is not awaiting approval"
            : `Could not approve (${err})`;
      return NextResponse.json({ error: message }, { status: 409 });
    }

    const paymentToken = generateSponsorAccessToken();
    const deadline =
      (rpc as { payment_deadline?: string }).payment_deadline ||
      new Date(
        Date.now() + APPROVAL_PAYMENT_DEADLINE_HOURS * 3600_000
      ).toISOString();

    await db
      .from("sponsor_applications")
      .update({
        payment_token_hash: hashSponsorAccessToken(paymentToken),
        payment_token_expires_at: deadline,
        approved_pricing_snapshot: snapshot,
        requested_changes: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", applicationId);

    const payUrl = buildApprovalPaymentUrl(applicationId, paymentToken);

    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "approve_for_payment",
      meta: { payment_deadline: deadline },
    });

    try {
      const approveLines = [
        "Your Fayframe sponsorship request has been approved!",
        "",
        `Brand: ${app.brand_name}`,
        `Slot: ${String(app.slot_number).padStart(2, "0")}`,
        `Tagline: ${app.tagline}`,
        `Website: ${app.destination_url}`,
        "",
        `First month: ${pricing.introDisplay}`,
        `Then: ${pricing.recurringDisplay}/month`,
        "Billing: monthly subscription via Dodo Payments",
        "Cancel anytime — placement continues through the paid period.",
        "",
        `Pay within 48 hours (deadline: ${new Date(deadline).toUTCString()}).`,
        "If you do not pay in time, the slot hold is released.",
        "",
        "Pay now and activate your sponsorship:",
        payUrl,
        "",
        "This link is private and expires with the payment window.",
      ];
      await sendSponsorMail({
        to: app.contact_email,
        subject: "Your Fayframe sponsorship request has been approved!",
        text: approveLines.join("\n"),
        html: sponsorMailHtml({
          lines: approveLines.filter((l) => l !== payUrl),
          cta: { label: "Pay now and activate", href: payUrl },
        }),
      });
    } catch (e) {
      console.error("approval payment mail failed", e);
    }

    return NextResponse.json({
      ok: true,
      paymentDeadline: deadline,
      // Never return payment token to browser admin UI — email only
    });
  }

  // ---- Request changes ----
  if (action === "request_changes") {
    const instructions = String(body.reason || body.instructions || "").trim();
    if (!instructions) {
      return NextResponse.json(
        { error: "Written change instructions are required" },
        { status: 400 }
      );
    }
    if (
      !["pending_review", "changes_requested"].includes(app.application_status)
    ) {
      return NextResponse.json(
        { error: "Only pending applications can request changes" },
        { status: 400 }
      );
    }

    const rawToken = generateSponsorAccessToken();
    await transitionApplication(applicationId, "changes_requested", {
      requested_changes: instructions,
      admin_reviewed_by: admin.id,
      admin_reviewed_at: new Date().toISOString(),
      access_token_hash: hashSponsorAccessToken(rawToken),
      access_token_expires_at: sponsorTokenExpiryIso(),
    });

    const editUrl = buildGuestExchangeUrl(applicationId, rawToken);
    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "request_changes",
      reason: instructions,
    });
    try {
      const changeLines = [
        `Thanks for applying to sponsor Fayframe with “${app.brand_name}”.`,
        "",
        "We need a few updates before we can approve your placement:",
        "",
        instructions,
        "",
        "You can update your logo, brand name, tagline, website, and notes.",
        "No payment is required at this stage.",
        "",
        "Secure edit link:",
        editUrl,
      ];
      await sendSponsorMail({
        to: app.contact_email,
        subject: "Fayframe sponsorship — changes requested",
        text: changeLines.join("\n"),
        html: sponsorMailHtml({
          lines: changeLines.slice(0, -2),
          cta: { label: "Update your application", href: editUrl },
        }),
      });
    } catch (e) {
      console.error("request_changes mail failed", e);
    }
    return NextResponse.json({ ok: true });
  }

  // ---- Reject (no payment collected in review-first flow) ----
  if (action === "reject") {
    const reason = String(body.reason || "").trim();
    if (!reason) {
      return NextResponse.json({ error: "Rejection reason required" }, { status: 400 });
    }
    if (
      ![
        "pending_review",
        "changes_requested",
        "approved_awaiting_payment",
        "approved_payment_expired",
      ].includes(app.application_status)
    ) {
      return NextResponse.json(
        { error: "This application cannot be rejected in its current state" },
        { status: 400 }
      );
    }

    await transitionApplication(applicationId, "rejected", {
      rejection_reason: reason,
      admin_reviewed_by: admin.id,
      admin_reviewed_at: new Date().toISOString(),
      payment_token_hash: null,
      payment_token_expires_at: null,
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

    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "reject",
      reason,
    });

    try {
      const rejectLines = [
        `Your sponsorship application for “${app.brand_name}” was not approved.`,
        "",
        `Reason: ${reason}`,
        "",
        "No payment was taken for this request.",
        "You are welcome to submit a new request later.",
      ];
      await sendSponsorMail({
        to: app.contact_email,
        subject: "Fayframe sponsorship application update",
        text: rejectLines.join("\n"),
        html: sponsorMailHtml({ lines: rejectLines }),
      });
    } catch (e) {
      console.error("reject mail failed", e);
    }

    return NextResponse.json({ ok: true });
  }

  if (action === "pause") {
    if (app.application_status !== "active") {
      return NextResponse.json({ error: "Only active sponsors can be paused" }, { status: 400 });
    }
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
    if (app.application_status !== "paused") {
      return NextResponse.json({ error: "Only paused sponsors can be resumed" }, { status: 400 });
    }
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

  // Legacy: reapprove expired unpaid
  if (action === "reapprove") {
    if (app.application_status !== "approved_payment_expired") {
      return NextResponse.json(
        { error: "Only expired unpaid approvals can be reapproved" },
        { status: 400 }
      );
    }
    await transitionApplication(applicationId, "pending_review", {
      payment_deadline: null,
      payment_token_hash: null,
      payment_token_expires_at: null,
    });
    await auditAdmin({
      adminUserId: admin.id,
      applicationId,
      action: "reapprove_to_pending",
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
