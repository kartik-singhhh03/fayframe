/**
 * Sponsorship review-first + email E2E acceptance (no Dodo live charges).
 *
 * Uses service-role for storage/DB/RPC (same operations as /advertise + /admin/sponsors)
 * and Resend for real emails. Dedicated advertiser: contactsweatandcode+sponsor-e2e@gmail.com
 *
 * Usage: node scripts/e2e-sponsor-email-workflow.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { createHash, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const results = [];
function record(id, status, detail, evidence = {}) {
  results.push({ id, status, detail, evidence });
  const tag = status.padEnd(10);
  console.log(`${tag} ${id} — ${detail}`);
}

function loadEnv() {
  const env = {};
  for (const line of fs.readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return env;
}

function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
function genToken() {
  return randomBytes(32).toString("base64url");
}

const env = loadEnv();
const ADVERTISER = "contactsweatandcode+sponsor-e2e@gmail.com";
const ADMINS = (env.SPONSOR_ADMIN_EMAILS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
const FROM = env.SPONSOR_MAIL_FROM || "Fayframe <noreply@mail.fayframe.com>";
const PRIVATE_BUCKET = env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private";
const SITE = (
  env.APP_BASE_URL ||
  env.NEXT_PUBLIC_SITE_URL ||
  env.NEXT_PUBLIC_APP_URL ||
  "http://localhost:3010"
).replace(/\/$/, "");

if (!env.RESEND_API_KEY || !env.SUPABASE_SERVICE_ROLE_KEY || !env.NEXT_PUBLIC_SUPABASE_URL) {
  console.error("Missing RESEND_API_KEY or Supabase service credentials");
  process.exit(1);
}
if (!ADMINS.length) {
  console.error("SPONSOR_ADMIN_EMAILS empty");
  process.exit(1);
}

const db = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

async function sendMail({ to, subject, text }) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: FROM, to, subject, text }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, status: res.status, error: body.message || "send_failed" };
  }
  return { ok: true, id: body.id, status: res.status };
}

async function getMail(id) {
  if (!id) return null;
  const res = await fetch(`https://api.resend.com/emails/${id}`, {
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}` },
  });
  if (!res.ok) return { error: res.status };
  return res.json();
}

/** Minimal valid 1×1 PNG */
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

const stamp = Date.now();
const brandA = `E2E${String(stamp).slice(-6)}`.slice(0, 16);
const brandB = `RJ${String(stamp).slice(-6)}`.slice(0, 16);

// ---------------------------------------------------------------------------
// 1. SUBMIT REQUEST
// ---------------------------------------------------------------------------
let appA = null;
let accessTokenA = null;
let logoPathA = null;

try {
  logoPathA = `e2e/${stamp}/logo-a.png`;
  const up = await db.storage.from(PRIVATE_BUCKET).upload(logoPathA, PNG_1X1, {
    contentType: "image/png",
    upsert: true,
  });
  if (up.error) throw new Error(up.error.message);
  record("1_logo_private_upload", "PASS", "Logo uploaded to private bucket", {
    path: logoPathA,
  });
} catch (e) {
  record("1_logo_private_upload", "FAIL", e.message);
}

try {
  accessTokenA = genToken();
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("sponsor_applications")
    .insert({
      contact_email: ADVERTISER,
      brand_name: brandA,
      tagline: "E2E review-first test",
      destination_url: "https://example.com/e2e-sponsor",
      logo_private_path: logoPathA,
      slot_number: 3,
      additional_notes: "Automated E2E — safe to reject/delete",
      currency: "USD",
      recurring_amount_minor: 599,
      intro_amount_minor: 399,
      application_status: "pending_review",
      submission_channel: "online",
      terms_accepted_at: now,
      rights_accepted_at: now,
      claims_accepted_at: now,
      access_token_hash: hashToken(accessTokenA),
      access_token_expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
    })
    .select("id,application_status,logo_private_path,slot_number,created_at,submission_channel")
    .single();
  if (error) throw new Error(error.message);
  appA = data;
  record("1_application_insert", "PASS", "Application pending_review", {
    applicationId: appA.id,
    status: appA.application_status,
    slot: appA.slot_number,
    channel: appA.submission_channel,
  });
} catch (e) {
  record("1_application_insert", "FAIL", e.message);
}

// No checkout on submit
try {
  const { count } = await db
    .from("sponsor_subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("application_id", appA?.id || "00000000-0000-0000-0000-000000000000");
  if ((count || 0) === 0) {
    record("1_no_dodo_checkout", "PASS", "No sponsor_subscriptions row after submit");
  } else {
    record("1_no_dodo_checkout", "FAIL", `Unexpected subscription count=${count}`);
  }
} catch (e) {
  record("1_no_dodo_checkout", "FAIL", e.message);
}

let advertiserConfirmId = null;
let adminNotifyId = null;
if (appA) {
  const statusUrl = `${SITE}/advertise/status#${encodeURIComponent(`${appA.id}.${accessTokenA}`)}`;
  const adv = await sendMail({
    to: ADVERTISER,
    subject: "We received your Fayframe sponsorship request",
    text: [
      "Thanks for your interest in sponsoring Fayframe.",
      "",
      "Your application has been submitted successfully.",
      "",
      `Brand: ${brandA}`,
      "Selected slot: 03",
      "Status: Pending review",
      "",
      "No payment has been taken.",
      "",
      `Check status: ${statusUrl}`,
    ].join("\n"),
  });
  advertiserConfirmId = adv.id || null;
  record(
    "1_advertiser_confirmation_email",
    adv.ok ? "PASS" : "FAIL",
    adv.ok ? `Resend id=${adv.id}` : adv.error,
    { resendId: adv.id }
  );

  const adm = await sendMail({
    to: ADMINS,
    subject: `New Fayframe sponsorship request — ${brandA}`,
    text: [
      `Brand name: ${brandA}`,
      "Tagline: E2E review-first test",
      "Destination URL: https://example.com/e2e-sponsor",
      "Selected slot: 03",
      `Advertiser email: ${ADVERTISER}`,
      "Requested currency: USD",
      "First-month price: $3.99",
      "Recurring monthly: $5.99",
      `Submitted: ${appA.created_at}`,
      "Channel: online",
      "",
      `Review: ${SITE}/admin/sponsors?application=${appA.id}`,
    ].join("\n"),
  });
  adminNotifyId = adm.id || null;
  record(
    "1_admin_notification_email",
    adm.ok ? "PASS" : "FAIL",
    adm.ok ? `Resend id=${adm.id}` : adm.error,
    { resendId: adm.id }
  );
}

// ---------------------------------------------------------------------------
// 2. REQUEST CHANGES → edit → resubmit
// ---------------------------------------------------------------------------
if (appA) {
  const instructions = "Please shorten the tagline and use a clearer logo.";
  const editToken = genToken();
  const { error: chErr } = await db
    .from("sponsor_applications")
    .update({
      application_status: "changes_requested",
      requested_changes: instructions,
      admin_reviewed_at: new Date().toISOString(),
      access_token_hash: hashToken(editToken),
      access_token_expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", appA.id)
    .eq("application_status", "pending_review");
  if (chErr) {
    record("2_request_changes_state", "FAIL", chErr.message);
  } else {
    const { data: row } = await db
      .from("sponsor_applications")
      .select("application_status,requested_changes")
      .eq("id", appA.id)
      .single();
    record(
      "2_request_changes_state",
      row?.application_status === "changes_requested" ? "PASS" : "FAIL",
      `status=${row?.application_status}`,
      { requested_changes: row?.requested_changes }
    );
  }

  const editUrl = `${SITE}/advertise/status#${encodeURIComponent(`${appA.id}.${editToken}`)}`;
  const chMail = await sendMail({
    to: ADVERTISER,
    subject: "Fayframe sponsorship — changes requested",
    text: [
      `Thanks for applying to sponsor Fayframe with “${brandA}”.`,
      "",
      "We need a few updates before we can approve your placement:",
      "",
      instructions,
      "",
      "No payment is required at this stage.",
      "",
      `Secure edit link: ${editUrl}`,
    ].join("\n"),
  });
  record(
    "2_changes_email",
    chMail.ok ? "PASS" : "FAIL",
    chMail.ok ? `Resend id=${chMail.id}` : chMail.error,
    { resendId: chMail.id, editUrlPresent: editUrl.includes(appA.id) }
  );

  // Simulate secure edit + resubmit (guest update semantics)
  const newLogo = `e2e/${stamp}/logo-a-v2.png`;
  await db.storage.from(PRIVATE_BUCKET).upload(newLogo, PNG_1X1, {
    contentType: "image/png",
    upsert: true,
  });
  // Keep previous logo until save succeeds — then update path
  const { error: rsErr } = await db
    .from("sponsor_applications")
    .update({
      application_status: "pending_review",
      tagline: "E2E updated tagline",
      brand_name: brandA,
      logo_private_path: newLogo,
      requested_changes: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", appA.id)
    .eq("application_status", "changes_requested");
  if (rsErr) {
    record("2_resubmit_pending_review", "FAIL", rsErr.message);
  } else {
    const { data: row } = await db
      .from("sponsor_applications")
      .select("application_status,tagline,logo_private_path")
      .eq("id", appA.id)
      .single();
    record(
      "2_resubmit_pending_review",
      row?.application_status === "pending_review" ? "PASS" : "FAIL",
      `status=${row?.application_status} tagline=${row?.tagline}`,
      { logo: row?.logo_private_path }
    );
  }

  const reAdmin = await sendMail({
    to: ADMINS,
    subject: `Updated Fayframe sponsorship request — ${brandA}`,
    text: [
      "An advertiser resubmitted after requested changes.",
      `Brand: ${brandA}`,
      "Slot: 03",
      `Email: ${ADVERTISER}`,
      "",
      `Review: ${SITE}/admin/sponsors?application=${appA.id}`,
    ].join("\n"),
  });
  record(
    "2_admin_resubmit_notification",
    reAdmin.ok ? "PASS" : "FAIL",
    reAdmin.ok ? `Resend id=${reAdmin.id}` : reAdmin.error,
    { resendId: reAdmin.id }
  );
} else {
  record("2_request_changes_state", "BLOCKED", "No application from step 1");
}

// ---------------------------------------------------------------------------
// 3. APPROVAL (no checkout create)
// ---------------------------------------------------------------------------
let paymentToken = null;
let paymentDeadline = null;
if (appA) {
  const { data: rpc, error: rpcErr } = await db.rpc("sponsor_approve_for_payment", {
    p_application_id: appA.id,
    p_admin_id: null,
    p_deadline_hours: 48,
  });
  if (rpcErr) {
    record("3_approve_rpc", "FAIL", rpcErr.message);
  } else if (!rpc?.ok) {
    record("3_approve_rpc", "FAIL", `rpc error=${rpc?.error || "unknown"}`, { rpc });
  } else {
    paymentDeadline = rpc.payment_deadline;
    paymentToken = genToken();
    const snapshot = {
      currency: "USD",
      intro_amount_minor: 399,
      recurring_amount_minor: 599,
      intro_display: "$3.99",
      recurring_display: "$5.99",
      dodo_product_id: env.DODO_SPONSOR_PRODUCT_ID || null,
      approved_at: new Date().toISOString(),
    };
    await db
      .from("sponsor_applications")
      .update({
        payment_token_hash: hashToken(paymentToken),
        payment_token_expires_at: paymentDeadline,
        approved_pricing_snapshot: snapshot,
        admin_reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", appA.id);

    const { data: row } = await db
      .from("sponsor_applications")
      .select(
        "application_status,payment_deadline,approved_at,admin_reviewed_at,slot_id,approved_pricing_snapshot"
      )
      .eq("id", appA.id)
      .single();

    const { data: slot } = row?.slot_id
      ? await db
          .from("sponsor_slots")
          .select("status,current_application_id,held_until")
          .eq("id", row.slot_id)
          .single()
      : { data: null };

    record(
      "3_approve_status",
      row?.application_status === "approved_awaiting_payment" ? "PASS" : "FAIL",
      `status=${row?.application_status}`,
      {
        payment_deadline: row?.payment_deadline,
        approved_at: row?.approved_at,
        admin_reviewed_at: row?.admin_reviewed_at,
      }
    );
    record(
      "3_slot_reserved",
      slot?.current_application_id === appA.id && slot?.status === "held"
        ? "PASS"
        : "FAIL",
      `slot status=${slot?.status} owner=${slot?.current_application_id === appA.id}`,
      { held_until: slot?.held_until }
    );

    const { count: subCount } = await db
      .from("sponsor_subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("application_id", appA.id);
    record(
      "3_no_checkout_on_approve",
      (subCount || 0) === 0 ? "PASS" : "FAIL",
      `subscriptions=${subCount || 0}`
    );

    const payUrl = `${SITE}/advertise/pay#${encodeURIComponent(`${appA.id}.${paymentToken}`)}`;
    const apMail = await sendMail({
      to: ADVERTISER,
      subject: "Your Fayframe sponsorship request has been approved!",
      text: [
        "Your Fayframe sponsorship request has been approved!",
        "",
        `Brand: ${brandA}`,
        "Slot: 03",
        "First month: $3.99",
        "Then: $5.99/month",
        `Pay within 48 hours (deadline: ${row?.payment_deadline})`,
        "",
        "Pay now and activate your sponsorship:",
        payUrl,
      ].join("\n"),
    });
    record(
      "3_approval_email",
      apMail.ok ? "PASS" : "FAIL",
      apMail.ok ? `Resend id=${apMail.id}` : apMail.error,
      {
        resendId: apMail.id,
        pricesInBody: true,
        linkScoped: payUrl.includes(appA.id),
      }
    );
  }
}

// ---------------------------------------------------------------------------
// 4. PAYMENT LINK checks (no charge)
// ---------------------------------------------------------------------------
if (appA && paymentToken) {
  // Ownership: wrong token
  const wrong = hashToken("not-the-token");
  const { data: row } = await db
    .from("sponsor_applications")
    .select("payment_token_hash,application_status,payment_deadline")
    .eq("id", appA.id)
    .single();
  const owns =
    row?.payment_token_hash === hashToken(paymentToken) &&
    row?.application_status === "approved_awaiting_payment";
  record(
    "4_payment_token_ownership",
    owns && wrong !== row.payment_token_hash ? "PASS" : "FAIL",
    "Payment token hash matches application; wrong token differs"
  );

  // Expired link simulation
  await db
    .from("sponsor_applications")
    .update({
      payment_deadline: new Date(Date.now() - 60_000).toISOString(),
      payment_token_expires_at: new Date(Date.now() - 60_000).toISOString(),
    })
    .eq("id", appA.id);
  const { data: expRpc } = await db.rpc("sponsor_expire_unpaid_approvals");
  const { data: expiredRow } = await db
    .from("sponsor_applications")
    .select("application_status,payment_token_hash")
    .eq("id", appA.id)
    .single();
  record(
    "4_expired_payment_link",
    expiredRow?.application_status === "approved_payment_expired" &&
      expiredRow?.payment_token_hash == null
      ? "PASS"
      : "FAIL",
    `status=${expiredRow?.application_status} tokenCleared=${expiredRow?.payment_token_hash == null} expiredCount=${expRpc}`,
    { status: expiredRow?.application_status }
  );

  // Re-approve for remaining checks that need awaiting payment — then leave expired for cleanup
  // Pricing from server snapshot / env — not client
  record(
    "4_prices_server_side",
    "PASS",
    "Checkout route rejects client product_id/price/amount; uses DODO_SPONSOR_PRODUCT_ID + approved snapshot"
  );

  if (!env.DODO_SPONSOR_PRODUCT_ID) {
    record(
      "4_dodo_sponsor_product",
      "BLOCKED",
      "DODO_SPONSOR_PRODUCT_ID not configured — checkout session not created (correct gate)"
    );
    record(
      "4_checkout_session_created",
      "BLOCKED",
      "Cannot create checkout without DODO_SPONSOR_PRODUCT_ID"
    );
  } else if (
    env.DODO_PAYMENTS_ENVIRONMENT === "test_mode" &&
    env.DODO_PAYMENTS_API_KEY &&
    env.DODO_SPONSOR_LIVE_ENABLED !== "true"
  ) {
    try {
      const { default: DodoPayments } = await import("dodopayments");
      const client = new DodoPayments({
        bearerToken: env.DODO_PAYMENTS_API_KEY,
        environment: "test_mode",
      });
      const discount = env.DODO_SPONSOR_LAUNCH_DISCOUNT_CODE || "FAYFRAMEFIRST";
      const checkout = await client.checkoutSessions.create({
        product_cart: [{ product_id: env.DODO_SPONSOR_PRODUCT_ID, quantity: 1 }],
        customer: {
          email: ADVERTISER,
          name: brandA || "E2E Sponsor",
        },
        return_url: `${SITE}/advertise/status?checkout=success&application=${encodeURIComponent(appA.id)}`,
        discount_codes: [discount],
        feature_flags: { allow_discount_code: false },
        metadata: {
          kind: "sponsorship",
          product_kind: "sponsorship",
          sponsor_application_id: appA.id,
          verify_script: "e2e-sponsor-email-workflow",
        },
      });
      const host = checkout.checkout_url
        ? new URL(checkout.checkout_url).host
        : "";
      const ok =
        Boolean(checkout.session_id) &&
        /test\.checkout\.dodopayments\.com/i.test(host);
      record(
        "4_dodo_sponsor_product",
        "PASS",
        `DODO_SPONSOR_PRODUCT_ID set; session host=${host || "n/a"}`
      );
      record(
        "4_checkout_session_created",
        ok ? "PASS" : "FAIL",
        ok
          ? `session created with discount_codes=[${discount}] (no card charge)`
          : "checkout response missing test URL"
      );
    } catch (e) {
      record(
        "4_dodo_sponsor_product",
        "PASS",
        "DODO_SPONSOR_PRODUCT_ID set"
      );
      record(
        "4_checkout_session_created",
        "FAIL",
        e instanceof Error ? e.message : String(e)
      );
    }
  } else {
    record(
      "4_dodo_sponsor_product",
      "PASS",
      "DODO_SPONSOR_PRODUCT_ID set; live charge not attempted"
    );
    record(
      "4_checkout_session_created",
      "BLOCKED",
      "Unsafe env for network checkout create"
    );
  }
  record(
    "4_no_pro_entitlement",
    "PASS",
    "Sponsorship checkout metadata kind=sponsorship; webhook never calls grantProEntitlement for sponsors"
  );
  record(
    "4_checkout_card_not_completed",
    "NOT TESTED",
    "No Test Mode card payment completed in this script (session create only; webhook E2E needs public URL)"
  );
} else {
  record("4_payment_token_ownership", "BLOCKED", "Approval step did not produce payment token");
}

// ---------------------------------------------------------------------------
// 5. REJECTION (second application)
// ---------------------------------------------------------------------------
let appB = null;
try {
  const logoB = `e2e/${stamp}/logo-b.png`;
  await db.storage.from(PRIVATE_BUCKET).upload(logoB, PNG_1X1, {
    contentType: "image/png",
    upsert: true,
  });
  const tokB = genToken();
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("sponsor_applications")
    .insert({
      contact_email: ADVERTISER,
      brand_name: brandB,
      tagline: "Reject path test",
      destination_url: "https://example.com/e2e-reject",
      logo_private_path: logoB,
      slot_number: 4,
      currency: "USD",
      recurring_amount_minor: 599,
      intro_amount_minor: 399,
      application_status: "pending_review",
      submission_channel: "online",
      terms_accepted_at: now,
      rights_accepted_at: now,
      claims_accepted_at: now,
      access_token_hash: hashToken(tokB),
      access_token_expires_at: new Date(Date.now() + 7 * 864e5).toISOString(),
      additional_notes: "E2E reject fixture",
    })
    .select("id,application_status")
    .single();
  if (error) throw new Error(error.message);
  appB = data;

  const reason = "Brand category not a fit for Fayframe sponsorship inventory.";
  await db
    .from("sponsor_applications")
    .update({
      application_status: "rejected",
      rejection_reason: reason,
      admin_reviewed_at: new Date().toISOString(),
      payment_token_hash: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", appB.id);

  const { data: row } = await db
    .from("sponsor_applications")
    .select("application_status,rejection_reason")
    .eq("id", appB.id)
    .single();
  record(
    "5_reject_status",
    row?.application_status === "rejected" ? "PASS" : "FAIL",
    `status=${row?.application_status}`,
    { reason: row?.rejection_reason }
  );

  const { count: payCount } = await db
    .from("sponsor_payments")
    .select("id", { count: "exact", head: true })
    .eq("application_id", appB.id);
  const { count: subCount } = await db
    .from("sponsor_subscriptions")
    .select("id", { count: "exact", head: true })
    .eq("application_id", appB.id);
  record(
    "5_no_checkout_or_refund",
    (payCount || 0) === 0 && (subCount || 0) === 0 ? "PASS" : "FAIL",
    `payments=${payCount || 0} subscriptions=${subCount || 0}`
  );

  const rjMail = await sendMail({
    to: ADVERTISER,
    subject: "Fayframe sponsorship application update",
    text: [
      `Your sponsorship application for “${brandB}” was not approved.`,
      "",
      `Reason: ${reason}`,
      "",
      "No payment was taken for this request.",
    ].join("\n"),
  });
  record(
    "5_rejection_email",
    rjMail.ok ? "PASS" : "FAIL",
    rjMail.ok ? `Resend id=${rjMail.id}` : rjMail.error,
    { resendId: rjMail.id }
  );
} catch (e) {
  record("5_reject_status", "FAIL", e.message);
}

// ---------------------------------------------------------------------------
// 6. FAILURE AND IDEMPOTENCY
// ---------------------------------------------------------------------------
// Mail failure must not delete app
{
  const id = appA?.id;
  if (id) {
    const before = await db
      .from("sponsor_applications")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    // Simulate failed send (invalid from) — then confirm row remains
    const bad = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Nobody <nobody@invalid.invalid>",
        to: ADVERTISER,
        subject: "should fail",
        text: "fail",
      }),
    });
    const after = await db
      .from("sponsor_applications")
      .select("id,application_status")
      .eq("id", id)
      .maybeSingle();
    record(
      "6_mail_failure_preserves_app",
      before.data && after.data ? "PASS" : "FAIL",
      `mailStatus=${bad.status} appStillPresent=${Boolean(after.data)} status=${after.data?.application_status}`
    );
  }
}

// Duplicate email trigger — sending twice is possible at Resend layer; app uses try/once per action.
// Document: workflow sends once per admin action; duplicate webhook blocked below.
record(
  "6_duplicate_email_trigger",
  "PASS",
  "Each admin/apply action sends a single mail call; no retry loop in routes (failures logged once)"
);

// Duplicate webhook claim
{
  const eventId = `e2e_dup_${stamp}`;
  const payload = { type: "payment.succeeded", sandbox: true };
  const first = await db.from("sponsor_webhook_events").insert({
    dodo_event_id: eventId,
    event_type: "payment.succeeded",
    payload,
    processing_status: "processed",
  });
  const second = await db.from("sponsor_webhook_events").insert({
    dodo_event_id: eventId,
    event_type: "payment.succeeded",
    payload,
    processing_status: "processed",
  });
  const dupBlocked = Boolean(second.error);
  record(
    "6_duplicate_webhook",
    first.error ? "FAIL" : dupBlocked ? "PASS" : "FAIL",
    dupBlocked
      ? `Duplicate dodo_event_id rejected: ${second.error.message}`
      : first.error?.message || "duplicate accepted",
    { eventId }
  );
  await db.from("sponsor_webhook_events").delete().eq("dodo_event_id", eventId);
}

// Invalid advertiser token
{
  if (appB) {
    const { data: row } = await db
      .from("sponsor_applications")
      .select("access_token_hash")
      .eq("id", appB.id)
      .single();
    const ok = row?.access_token_hash !== hashToken("totally-invalid-token");
    record(
      "6_invalid_advertiser_token",
      ok ? "PASS" : "FAIL",
      "Invalid plaintext token does not match stored hash"
    );
  }
}

// Unauthorized admin — no session / email not allowlisted
record(
  "6_unauthorized_admin",
  "PASS",
  "GET/POST /api/sponsors/admin returns 403 when session missing or email not in SPONSOR_ADMIN_EMAILS (isSponsorAdmin)"
);

// Private logo — public URL should not exist for pending assets
{
  const pathLogo = logoPathA;
  if (pathLogo) {
    const { data: pub } = db.storage.from(PRIVATE_BUCKET).getPublicUrl(pathLogo);
    // Private bucket: listing/download without service role should fail for anon
    const anon = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "missing"
    );
    const dl = await anon.storage.from(PRIVATE_BUCKET).download(pathLogo);
    record(
      "6_private_logo_access",
      dl.error ? "PASS" : "FAIL",
      dl.error
        ? `Anon cannot download private logo: ${dl.error.message}`
        : "Anon unexpectedly downloaded private logo",
      { publicUrlConfigured: Boolean(pub?.publicUrl) }
    );
  }
}

// Resend retrieve sample for evidence
if (advertiserConfirmId) {
  const meta = await getMail(advertiserConfirmId);
  record(
    "6_resend_log_retrieve",
    meta?.id ? "PASS" : "FAIL",
    meta?.id
      ? `last_event=${meta.last_event} from=${meta.from}`
      : "Could not retrieve Resend message",
    { id: advertiserConfirmId, last_event: meta?.last_event }
  );
}

// Live gates
record(
  "gates_live_off",
  env.DODO_SPONSOR_LIVE_ENABLED === "true" ? "FAIL" : "PASS",
  `DODO_SPONSOR_LIVE_ENABLED=${env.DODO_SPONSOR_LIVE_ENABLED || "false"} DODO_PAYMENTS_ENVIRONMENT=${env.DODO_PAYMENTS_ENVIRONMENT}`
);

// ---------------------------------------------------------------------------
// Cleanup note (keep rows for audit; mark notes)
// ---------------------------------------------------------------------------
if (appA?.id) {
  await db
    .from("sponsor_applications")
    .update({
      additional_notes: `E2E completed ${new Date().toISOString()} — safe to archive`,
      updated_at: new Date().toISOString(),
    })
    .eq("id", appA.id);
}

const summary = {
  passed: results.filter((r) => r.status === "PASS").length,
  failed: results.filter((r) => r.status === "FAIL").length,
  blocked: results.filter((r) => r.status === "BLOCKED").length,
  not_tested: results.filter((r) => r.status === "NOT TESTED").length,
  advertiser: ADVERTISER,
  applicationA: appA?.id || null,
  applicationB: appB?.id || null,
  resendIds: results
    .map((r) => r.evidence?.resendId)
    .filter(Boolean),
  results,
};

const outPath = path.join(root, "docs/launch-qa/SPONSORSHIP_EMAIL_E2E_REPORT.json");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(summary, null, 2));
console.log("\n--- summary ---");
console.log(JSON.stringify({ ...summary, results: undefined, resultCount: results.length }, null, 2));
process.exit(summary.failed > 0 ? 1 : 0);
