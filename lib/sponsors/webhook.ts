import { getDodoClient } from "@/lib/billing/dodo";
import {
  buildGuestExchangeUrl,
  generateSponsorAccessToken,
  hashSponsorAccessToken,
  sponsorTokenExpiryIso,
} from "@/lib/sponsors/access-token";
import { getSponsorProductId } from "@/lib/sponsors/pricing";
import {
  auditAdmin,
  beginSponsorWebhookEvent,
  completeSponsorWebhookEvent,
  failSponsorWebhookEvent,
  serviceDb,
  transitionApplication,
} from "@/lib/sponsors/service";
import { adminNotifyEmails, sendSponsorMail } from "@/lib/sponsors/mail";

function metaOf(data: Record<string, unknown>) {
  return (data.metadata || {}) as Record<string, unknown>;
}

export function isSponsorshipWebhookPayload(data: Record<string, unknown>) {
  const meta = metaOf(data);
  if (meta.kind === "sponsorship" || meta.product_kind === "sponsorship") {
    return true;
  }
  const productId = String(data.product_id || meta.dodo_product_id || "");
  const configured = getSponsorProductId();
  if (configured && productId && productId === configured) return true;
  if (meta.sponsor_application_id) return true;
  return false;
}

/**
 * Handle Dodo events for sponsorship ONLY.
 * Must never call grantProEntitlement / touch profiles.paid.
 */
export async function handleSponsorWebhookEvent(input: {
  eventId: string;
  eventType: string;
  data: Record<string, unknown>;
  fullEvent: unknown;
}) {
  // Idempotency: claim event as "processing"; duplicates / completed skip.
  if (input.eventId) {
    const claim = await beginSponsorWebhookEvent({
      eventId: input.eventId,
      eventType: input.eventType,
      payload: input.fullEvent,
    });
    if (claim === "duplicate") {
      return { ok: true, duplicate: true };
    }
  }

  try {
  const data = input.data;
  const meta = metaOf(data);
  const applicationId = String(
    meta.sponsor_application_id || meta.application_id || ""
  );
  if (!applicationId) {
    if (input.eventId) await completeSponsorWebhookEvent(input.eventId);
    return { ok: true, skipped: "no_application_id" };
  }

  const db = serviceDb();
  const { data: app } = await db
    .from("sponsor_applications")
    .select("*")
    .eq("id", applicationId)
    .maybeSingle();
  if (!app) {
    if (input.eventId) await completeSponsorWebhookEvent(input.eventId);
    return { ok: true, skipped: "unknown_application" };
  }

  const customerId = String(
    (data.customer as { customer_id?: string })?.customer_id ||
      data.customer_id ||
      ""
  );
  const subscriptionId = String(data.subscription_id || "");
  const productId = String(data.product_id || getSponsorProductId() || "");
  const paymentId = String(data.payment_id || data.paymentId || "");

  switch (input.eventType) {
    case "payment.succeeded":
    case "subscription.active":
    case "subscription.renewed":
    case "subscription.updated": {
      // Late payment after hold expired / slot reassigned — DB-time ownership check
      if (app.slot_id) {
        await db.rpc("sponsor_release_expired_holds");
        const { data: slot } = await db
          .from("sponsor_slots")
          .select("*")
          .eq("id", app.slot_id)
          .maybeSingle();
        const nowMs = Date.now();
        const heldByOther =
          Boolean(slot?.current_application_id) &&
          slot!.current_application_id !== applicationId;
        const holdStillValid =
          slot?.status === "held" &&
          Boolean(slot.held_until) &&
          Date.parse(String(slot.held_until)) > nowMs;
        const ownedByOther =
          heldByOther &&
          (["active", "pending_review", "paused"].includes(String(slot?.status)) ||
            holdStillValid);

        if (ownedByOther) {
          await transitionApplication(applicationId, "slot_conflict_refund");
          await refundAndCancelConflict({
            applicationId,
            paymentId,
            subscriptionId,
            email: app.contact_email,
          });
          break;
        }
      }

      await db.from("sponsor_subscriptions").upsert(
        {
          application_id: applicationId,
          dodo_customer_id: customerId || null,
          dodo_subscription_id: subscriptionId || null,
          dodo_product_id: productId || null,
          current_status: "active",
          currency: String(data.currency || app.currency || "USD"),
          amount_minor: Number(data.amount ?? app.recurring_amount_minor ?? 0) || null,
          current_period_end: (data.next_billing_date as string) || null,
          cancel_at_period_end: Boolean(data.cancel_at_next_billing_date),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "dodo_subscription_id" }
      );

      if (paymentId) {
        await db.from("sponsor_payments").upsert(
          {
            application_id: applicationId,
            dodo_payment_id: paymentId,
            amount_minor:
              Number(data.amount ?? app.intro_amount_minor ?? 0) || null,
            currency: String(data.currency || app.currency || "USD"),
            payment_status: "succeeded",
          },
          { onConflict: "dodo_payment_id" }
        );
      }

      if (
        [
          "held",
          "checkout_pending",
          "payment_pending",
          "payment_failed",
          "cancelled",
        ].includes(app.application_status)
      ) {
        await transitionApplication(applicationId, "pending_review");
        if (app.slot_id) {
          await db
            .from("sponsor_slots")
            .update({
              status: "pending_review",
              current_application_id: applicationId,
              held_until: null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", app.slot_id)
            .or(
              `current_application_id.is.null,current_application_id.eq.${applicationId},status.eq.available`
            );
        }

        // Rotate guest token so status link in email is valid without plaintext at rest.
        const rawToken = generateSponsorAccessToken();
        await db
          .from("sponsor_applications")
          .update({
            access_token_hash: hashSponsorAccessToken(rawToken),
            access_token_expires_at: sponsorTokenExpiryIso(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", applicationId);
        const statusUrl = buildGuestExchangeUrl(applicationId, rawToken);

        await sendSponsorMail({
          to: app.contact_email,
          subject: "Fayframe sponsorship — payment received, pending review",
          text: `Thanks for sponsoring Fayframe. Your payment for slot ${String(app.slot_number).padStart(2, "0")} was received. Your ad is pending manual review and is not live yet.\n\nCheck status (private link):\n${statusUrl}`,
        });
        const admins = adminNotifyEmails();
        if (admins.length) {
          await sendSponsorMail({
            to: admins,
            subject: `New paid sponsor application — slot ${app.slot_number}`,
            text: `Application ${applicationId} paid and awaits review. Brand: ${app.brand_name}`,
          });
        }
      } else if (app.application_status === "active") {
        // Renewal — extend campaign_end if provided
        if (data.next_billing_date) {
          await db
            .from("sponsor_applications")
            .update({
              campaign_end: data.next_billing_date,
              updated_at: new Date().toISOString(),
            })
            .eq("id", applicationId);
        }
      }
      break;
    }
    case "subscription.cancelled":
    case "subscription.expired": {
      await db
        .from("sponsor_subscriptions")
        .update({
          current_status: input.eventType.split(".")[1],
          updated_at: new Date().toISOString(),
        })
        .eq("application_id", applicationId);

      if (app.application_status === "cancel_at_period_end" || input.eventType === "subscription.expired") {
        await transitionApplication(applicationId, "expired");
        await db
          .from("sponsor_slots")
          .update({
            status: "available",
            current_application_id: null,
            held_until: null,
            updated_at: new Date().toISOString(),
          })
          .eq("current_application_id", applicationId);
      }
      break;
    }
    case "subscription.failed":
    case "subscription.on_hold": {
      await transitionApplication(applicationId, "payment_failed");
      await sendSponsorMail({
        to: app.contact_email,
        subject: "Fayframe sponsorship — payment issue",
        text: "We could not renew your Fayframe sponsorship. Update your payment method via the sponsor dashboard.",
      });
      break;
    }
    case "refund.succeeded": {
      await db
        .from("sponsor_payments")
        .update({ refund_status: "succeeded" })
        .eq("application_id", applicationId);
      if (
        ["rejected_refund_pending", "slot_conflict_refund"].includes(
          app.application_status
        )
      ) {
        await transitionApplication(applicationId, "rejected_refunded");
      }
      await sendSponsorMail({
        to: app.contact_email,
        subject: "Fayframe sponsorship — refund completed",
        text: "Your sponsorship payment refund has been completed.",
      });
      break;
    }
    default:
      break;
  }

  if (input.eventId) await completeSponsorWebhookEvent(input.eventId);
  return { ok: true };
  } catch (e) {
    if (input.eventId) {
      await failSponsorWebhookEvent(
        input.eventId,
        e instanceof Error ? e.message : "handler_failed"
      );
    }
    throw e;
  }
}

async function refundAndCancelConflict(input: {
  applicationId: string;
  paymentId: string;
  subscriptionId: string;
  email: string;
}) {
  const db = serviceDb();
  const client = getDodoClient();

  // Idempotent refund claim — retries must not create duplicate refunds
  let shouldCreateRefund = Boolean(input.paymentId);
  if (input.paymentId) {
    const { data: existing } = await db
      .from("sponsor_payments")
      .select("id,refund_status")
      .eq("dodo_payment_id", input.paymentId)
      .maybeSingle();

    if (
      existing?.refund_status === "succeeded" ||
      existing?.refund_status === "pending" ||
      existing?.refund_status === "processing"
    ) {
      shouldCreateRefund = false;
    } else {
      await db.from("sponsor_payments").upsert(
        {
          application_id: input.applicationId,
          dodo_payment_id: input.paymentId,
          payment_status: "succeeded",
          refund_status: "pending",
        },
        { onConflict: "dodo_payment_id" }
      );
    }
  }

  try {
    if (
      shouldCreateRefund &&
      input.paymentId &&
      typeof (client as unknown as { refunds?: { create: Function } }).refunds
        ?.create === "function"
    ) {
      await (
        client as unknown as {
          refunds: { create: (a: object) => Promise<unknown> };
        }
      ).refunds.create({
        payment_id: input.paymentId,
      });
      await db
        .from("sponsor_payments")
        .update({ refund_status: "processing" })
        .eq("dodo_payment_id", input.paymentId)
        .eq("refund_status", "pending");
    }
  } catch (e) {
    console.error("slot conflict refund failed", e);
    if (input.paymentId) {
      await db
        .from("sponsor_payments")
        .update({ refund_status: "failed" })
        .eq("dodo_payment_id", input.paymentId)
        .in("refund_status", ["pending", "processing"]);
    }
    const admins = adminNotifyEmails();
    if (admins.length) {
      await sendSponsorMail({
        to: admins,
        subject: "Sponsor slot conflict — refund failed",
        text: `Application ${input.applicationId} needs manual refund. ${e instanceof Error ? e.message : ""}`,
      });
    }
  }
  try {
    if (input.subscriptionId) {
      // Best-effort cancel — SDK surface varies by version
      const anyClient = client as unknown as {
        subscriptions?: { update?: Function; cancel?: Function };
      };
      if (anyClient.subscriptions?.update) {
        await anyClient.subscriptions.update(input.subscriptionId, {
          cancel_at_next_billing_date: true,
        });
      }
    }
  } catch (e) {
    console.error("slot conflict cancel failed", e);
  }
  await auditAdmin({
    action: "slot_conflict_refund",
    applicationId: input.applicationId,
    reason: "Payment arrived after slot reassigned",
  });
  const admins = adminNotifyEmails();
  if (admins.length) {
    await sendSponsorMail({
      to: admins,
      subject: "Sponsor slot conflict — refund initiated",
      text: `Application ${input.applicationId} paid after the slot was taken. Ad will not publish; refund/cancel initiated.`,
    });
  }
  await sendSponsorMail({
    to: input.email,
    subject: "Fayframe sponsorship — slot no longer available",
    text: "The sponsorship slot you paid for was taken before payment settled. We are refunding you and will not publish the ad.",
  });
}
