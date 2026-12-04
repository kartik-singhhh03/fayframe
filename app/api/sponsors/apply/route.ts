import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServiceSupabase } from "@/lib/billing/entitlements";
import type { BillingCountry } from "@/lib/billing/plans";
import { rateLimit } from "@/lib/billing/rate-limit";
import {
  generateSponsorAccessToken,
  hashSponsorAccessToken,
  setSponsorAccessCookie,
  sponsorTokenExpiryIso,
  buildGuestExchangeUrl,
} from "@/lib/sponsors/access-token";
import { sendSponsorMail } from "@/lib/sponsors/mail";
import { resolveSponsorPricing } from "@/lib/sponsors/pricing";
import {
  validateBrandName,
  validateDestinationUrl,
  validateEmail,
  validateNotes,
  validateTagline,
} from "@/lib/sponsors/validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const supabase = createRouteHandlerClient({ cookies });
    const {
      data: { session },
    } = await supabase.auth.getSession();

    // Guests can apply — sign-in is optional (status via hashed access token + cookie).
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

    const { data: app, error } = await db
      .from("sponsor_applications")
      .insert({
        user_id: session?.user?.id || null,
        contact_email: email.trim().toLowerCase(),
        brand_name: brandName.trim(),
        tagline: tagline.trim(),
        destination_url: destinationUrl.trim(),
        logo_private_path: logoPrivatePath,
        slot_number: slotNumber,
        additional_notes: notes.trim() || null,
        currency: pricing.currency,
        recurring_amount_minor: pricing.recurringMinor,
        intro_amount_minor: pricing.introMinor,
        application_status: "draft",
        terms_accepted_at: now,
        rights_accepted_at: now,
        claims_accepted_at: now,
        access_token_hash: tokenHash,
        access_token_expires_at: expiresAt,
      })
      .select("id")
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
    await sendSponsorMail({
      to: email.trim().toLowerCase(),
      subject: "Fayframe sponsorship — save your status link",
      text: `Your sponsorship draft for “${brandName.trim()}” was created.\n\nOpen this link on a private device to check status (do not forward publicly):\n${statusUrl}\n\nComplete payment from /advertise if you have not already.`,
    });

    return NextResponse.json({
      applicationId: app.id,
      accessToken: rawToken,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Apply failed" },
      { status: 500 }
    );
  }
}
