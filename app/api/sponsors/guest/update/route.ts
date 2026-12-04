import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/billing/rate-limit";
import {
  isSponsorTokenExpired,
  readSponsorAccessCookie,
  sponsorAccessTokensEqual,
} from "@/lib/sponsors/access-token";
import { buildAdminReviewUrl } from "@/lib/sponsors/access-token";
import {
  adminNotifyEmails,
  sendSponsorMail,
  sponsorMailHtml,
} from "@/lib/sponsors/mail";
import { serviceDb, transitionApplication } from "@/lib/sponsors/service";
import {
  validateBrandName,
  validateDestinationUrl,
  validateNotes,
  validateTagline,
} from "@/lib/sponsors/validation";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Advertiser resubmit after changes_requested.
 * Preserves previous logo until a new path is saved.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const applicationId = String(body.applicationId || "");
    const cookieCreds = readSponsorAccessCookie();
    const tokenHeader = req.headers.get("x-sponsor-access-token") || "";
    const bodyToken = String(body.accessToken || "");
    const token =
      bodyToken ||
      tokenHeader ||
      (cookieCreds?.applicationId === applicationId ? cookieCreds.token : "");

    if (!applicationId || !token) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const limited = rateLimit({
      key: `sponsor-guest-update:${applicationId}`,
      limit: 10,
      windowMs: 60_000,
    });
    if (!limited.ok) {
      return NextResponse.json({ error: "Too many attempts" }, { status: 429 });
    }

    const db = serviceDb();
    const { data: row } = await db
      .from("sponsor_applications")
      .select("*")
      .eq("id", applicationId)
      .maybeSingle();

    if (!row) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    if (isSponsorTokenExpired(row.access_token_expires_at)) {
      return NextResponse.json({ error: "Access expired" }, { status: 401 });
    }
    if (!sponsorAccessTokensEqual(token, row.access_token_hash)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (row.application_status !== "changes_requested") {
      return NextResponse.json(
        { error: "This application is not awaiting your updates" },
        { status: 400 }
      );
    }

    const brandName = String(body.brandName ?? row.brand_name);
    const tagline = String(body.tagline ?? row.tagline);
    const destinationUrl = String(body.destinationUrl ?? row.destination_url);
    const notes =
      body.notes != null ? String(body.notes) : row.additional_notes || "";
    const logoPrivatePath = body.logoPrivatePath
      ? String(body.logoPrivatePath)
      : row.logo_private_path;

    const err =
      validateBrandName(brandName) ||
      validateTagline(tagline) ||
      validateDestinationUrl(destinationUrl) ||
      validateNotes(notes);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
    if (!logoPrivatePath) {
      return NextResponse.json({ error: "Logo required" }, { status: 400 });
    }

    await transitionApplication(applicationId, "pending_review", {
      brand_name: brandName.trim(),
      tagline: tagline.trim(),
      destination_url: destinationUrl.trim(),
      additional_notes: notes.trim() || null,
      logo_private_path: logoPrivatePath,
      requested_changes: null,
    });

    const admins = adminNotifyEmails();
    if (admins.length) {
      try {
        const reviewUrl = buildAdminReviewUrl(applicationId);
        const resubmitLines = [
          "An advertiser resubmitted after requested changes.",
          `Brand: ${brandName.trim()}`,
          `Slot: ${String(row.slot_number).padStart(2, "0")}`,
          `Email: ${row.contact_email}`,
          "",
          "Review:",
          reviewUrl,
        ];
        await sendSponsorMail({
          to: admins,
          subject: `Updated Fayframe sponsorship request — ${brandName.trim()}`,
          text: resubmitLines.join("\n"),
          html: sponsorMailHtml({
            lines: resubmitLines.slice(0, -2),
            cta: { label: "Open admin review", href: reviewUrl },
          }),
        });
      } catch (e) {
        console.error("resubmit admin mail failed", e);
      }
    }

    return NextResponse.json({ ok: true, status: "pending_review" });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Update failed" },
      { status: 500 }
    );
  }
}
