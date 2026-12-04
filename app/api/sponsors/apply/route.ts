import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/billing/entitlements";
import type { BillingCountry } from "@/lib/billing/plans";
import { rateLimit } from "@/lib/billing/rate-limit";
import {
  buildAdminReviewUrl,
  buildGuestExchangeUrl,
  generateSponsorAccessToken,
  hashSponsorAccessToken,
  setSponsorAccessCookie,
  sponsorTokenExpiryIso,
} from "@/lib/sponsors/access-token";
import {
  adminNotifyEmails,
  sendSponsorMail,
  sponsorMailHtml,
} from "@/lib/sponsors/mail";
import { resolveSponsorPricing } from "@/lib/sponsors/pricing";
import {
  validateBrandName,
  validateDestinationUrl,
  validateEmail,
  validateNotes,
  validateTagline,
} from "@/lib/sponsors/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Review-first apply: save request as pending_review.
 * No Dodo checkout, no slot exclusive hold, no charge.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    const email = String(body.email || session?.user?.email || "");
    const rateKey =
      session?.user?.id ||
      email.toLowerCase() ||
      req.headers.get("x-forwarded-for") ||
      "anon";
    const limited = rateLimit({
      key: `sponsor-apply:${rateKey}`,
      limit: 12,
      windowMs: 60_000,
    });
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
    }

    const brandName = String(body.brandName || "");
    const tagline = String(body.tagline || "");
    const destinationUrl = String(body.destinationUrl || "");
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
    if (!logoPrivatePath) {
      return NextResponse.json({ error: "Logo upload required" }, { status: 400 });
    }
    if (!body.acceptTerms || !body.acceptRights || !body.acceptClaims) {
      return NextResponse.json(
        { error: "Accept all sponsorship confirmations to continue" },
        { status: 400 }
      );
    }

    const pricing = resolveSponsorPricing(country);
    const now = new Date().toISOString();
    const rawToken = generateSponsorAccessToken();
    const tokenHash = hashSponsorAccessToken(rawToken);
    const expiresAt = sponsorTokenExpiryIso();
    const db = createServiceSupabase();
    const contact = email.trim().toLowerCase();
    const brand = brandName.trim();

    const { data: app, error } = await db
      .from("sponsor_applications")
      .insert({
        user_id: session?.user?.id || null,
        contact_email: contact,
        brand_name: brand,
        tagline: tagline.trim(),
        destination_url: destinationUrl.trim(),
        logo_private_path: logoPrivatePath,
        slot_number: slotNumber,
        additional_notes: notes.trim() || null,
        currency: pricing.currency,
        recurring_amount_minor: pricing.recurringMinor,
        intro_amount_minor: pricing.introMinor,
        application_status: "pending_review",
        submission_channel: "online",
        terms_accepted_at: now,
        rights_accepted_at: now,
        claims_accepted_at: now,
        access_token_hash: tokenHash,
        access_token_expires_at: expiresAt,
      })
      .select("id,created_at")
      .single();

    if (error || !app) {
      return NextResponse.json(
        {
          error:
            error?.message ||
            "Could not create application. Ensure the sponsorship migration is applied.",
        },
        { status: 500 }
      );
    }

    setSponsorAccessCookie(app.id, rawToken);
    const statusUrl = buildGuestExchangeUrl(app.id, rawToken);
    const reviewUrl = buildAdminReviewUrl(app.id);

    // Advertiser confirmation — never block persistence on mail failure
    try {
      const advertiserLines = [
        "Thanks for your interest in sponsoring Fayframe.",
        "",
        "Your application has been submitted successfully.",
        "",
        `Brand: ${brand}`,
        `Selected slot: ${String(slotNumber).padStart(2, "0")}`,
        "Status: Pending review",
        "",
        "Our team will review the information and contact you by email.",
        "No payment has been taken.",
        "",
        "If changes are needed, we'll email you with instructions.",
        "",
        "Check status (private link — do not forward publicly):",
        statusUrl,
      ];
      await sendSponsorMail({
        to: contact,
        subject: "We received your Fayframe sponsorship request",
        text: advertiserLines.join("\n"),
        html: sponsorMailHtml({
          lines: advertiserLines.slice(0, -2),
          cta: { label: "Check application status", href: statusUrl },
        }),
      });
    } catch (e) {
      console.error("sponsor apply advertiser mail failed", e);
    }

    // Admin notification
    const admins = adminNotifyEmails();
    if (admins.length) {
      let logoPreviewNote =
        "Logo stored privately (open admin dashboard to review).";
      try {
        const { data: signed } = await db.storage
          .from(
            process.env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private"
          )
          .createSignedUrl(logoPrivatePath, 60 * 60);
        if (signed?.signedUrl) {
          logoPreviewNote = `Short-lived logo preview (expires ~1h):\n${signed.signedUrl}`;
        }
      } catch {
        /* keep fallback note */
      }

      try {
        const adminLines = [
          `Brand name: ${brand}`,
          `Tagline: ${tagline.trim()}`,
          `Destination URL: ${destinationUrl.trim()}`,
          `Selected slot: ${String(slotNumber).padStart(2, "0")}`,
          `Advertiser email: ${contact}`,
          `Additional notes: ${notes.trim() || "(none)"}`,
          `Requested currency: ${pricing.currency}`,
          `First-month price: ${pricing.introDisplay}`,
          `Recurring monthly: ${pricing.recurringDisplay}`,
          `Submitted: ${app.created_at || now}`,
          `Channel: online`,
          "",
          logoPreviewNote,
          "",
          "Review sponsorship application:",
          reviewUrl,
        ];
        await sendSponsorMail({
          to: admins,
          subject: `New Fayframe sponsorship request — ${brand}`,
          text: adminLines.join("\n"),
          html: sponsorMailHtml({
            lines: adminLines.slice(0, -2),
            cta: { label: "Open admin review", href: reviewUrl },
          }),
        });
      } catch (e) {
        console.error("sponsor apply admin mail failed", e);
      }
    }

    return NextResponse.json({
      applicationId: app.id,
      accessToken: rawToken,
      status: "pending_review",
      statusUrl,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Apply failed" },
      { status: 500 }
    );
  }
}
