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
  expireUnpaidApprovals,
  failSponsorWebhookEvent,
  serviceDb,
  transitionApplication,
} from "@/lib/sponsors/service";
import {
  adminNotifyEmails,
  sendSponsorMail,
  sponsorMailHtml,
} from "@/lib/sponsors/mail";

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

async function publishLogo(
  db: ReturnType<typeof serviceDb>,
  applicationId: string,
  privatePath: string | null,
  existingPublic: string | null
) {
  if (existingPublic) return existingPublic;
  if (!privatePath) return null;
  const publicBucket =
    process.env.SPONSOR_STORAGE_BUCKET_PUBLIC || "sponsor-logos-public";
  const privateBucket =
    process.env.SPONSOR_STORAGE_BUCKET_PRIVATE || "sponsor-logos-private";
  const { data: file } = await db.storage.from(privateBucket).download(privatePath);
  if (!file) return null;
  const bytes = Buffer.from(await file.arrayBuffer());
  const dest = `live/${applicationId}-${Date.now()}`;
  await db.storage.from(publicBucket).upload(dest, bytes, {
    upsert: true,
    contentType: file.type || "image/png",
  });
  const { data: pub } = db.storage.from(publicBucket).getPublicUrl(dest);
  return pub.publicUrl;
}

/**
 * Handle Dodo events for sponsorship ONLY.
 * Must never call grantProEntitlement / touch profiles.paid.
 * Go-live only after approval AND verified payment webhook.
 */
export async function handleSponsorWebhookEvent(input: {
  eventId: string;
  eventType: string;
  data: Record<string, unknown>;
  fullEvent: unknown;
}) {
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

    await expireUnpaidApprovals();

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
    const configuredProduct = getSponsorProductId();
    const productId = String(data.product_id || configuredProduct || "");
    const paymentId = String(data.payment_id || data.paymentId || "");

    // Reject wrong product — never activate Pro product as sponsorship
    if (
      configuredProduct &&
      productId &&
      productId !== configuredProduct &&
      ["payment.succeeded", "subscription.active"].includes(input.eventType)
    ) {
      console.error("sponsor webhook product mismatch", {
        applicationId,
        productId,
        configuredProduct,
      });
      if (input.eventId) await completeSponsorWebhookEvent(input.eventId);
      return { ok: true, skipped: "product_mismatch" };
    }

    switch (input.eventType) {
      case "payment.succeeded":
      case "subscription.active":
      case "subscription.renewed":
      case "subscription.updated": {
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
            (["active", "pending_review", "paused"].includes(
              String(slot?.status)
            ) ||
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
            amount_minor:
              Number(data.amount ?? app.recurring_amount_minor ?? 0) || null,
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

        const activatable = [
          "approved_awaiting_payment",
          "checkout_pending",
          "payment_pending",
        ].includes(app.application_status);

        if (activatable) {
          const publicUrl = await publishLogo(
            db,
            applicationId,
            app.logo_private_path,
            app.logo_public_url
          );

          const { data: rpc } = await db.rpc("sponsor_activate_after_payment", {
            p_application_id: applicationId,
          });

          if (rpc && (rpc as { ok?: boolean }).ok === false) {
            const err = (rpc as { error?: string }).error;
            if (err === "slot_reassigned" || err === "payment_deadline_passed") {
              await transitionApplication(applicationId, "slot_conflict_refund");
              await refundAndCancelConflict({
                applicationId,
                paymentId,
                subscriptionId,
                email: app.contact_email,
              });
              break;
            }
            // Fallback activate if RPC missing
            await transitionApplication(applicationId, "active", {
              logo_public_url: publicUrl,
              campaign_start: new Date().toISOString(),
              payment_token_hash: null,
              payment_token_expires_at: null,
            });
            if (app.slot_id) {
              await db
                .from("sponsor_slots")
                .update({
                  status: "active",
                  current_application_id: applicationId,
                  held_until: null,
                  updated_at: new Date().toISOString(),
                })
                .eq("id", app.slot_id)
                .eq("current_application_id", applicationId);
            }
          } else if (publicUrl) {
            await db
              .from("sponsor_applications")
              .update({
                logo_public_url: publicUrl,
                updated_at: new Date().toISOString(),
              })
              .eq("id", applicationId);
          }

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

          const liveLines = [
            `Your brand “${app.brand_name}” is now live on slot ${String(app.slot_number).padStart(2, "0")}.`,
            "",
            "Thank you for sponsoring Fayframe.",
            "",
            "Status link:",
            statusUrl,
          ];
          await sendSponsorMail({
            to: app.contact_email,
            subject: "Your Fayframe sponsorship is live",
            text: liveLines.join("\n"),
            html: sponsorMailHtml({
              lines: liveLines.slice(0, -2),
              cta: { label: "View sponsorship status", href: statusUrl },
            }),
          });
          const admins = adminNotifyEmails();
          if (admins.length) {
            await sendSponsorMail({
              to: admins,
              subject: `Sponsor live — ${app.brand_name} · slot ${app.slot_number}`,
              text: `Application ${applicationId} paid and is active.`,
            });
          }
        } else if (app.application_status === "active") {
          if (data.next_billing_date) {
            await db
              .from("sponsor_applications")
              .update({
                campaign_end: data.next_billing_date,
                updated_at: new Date().toISOString(),
              })
              .eq("id", applicationId);
          }
        } else if (
          // Legacy pay-first rows still in flight
          ["held", "draft", "cancelled", "payment_failed"].includes(
            app.application_status
          )
        ) {
          // Do not auto-activate unpaid-review legacy path; mark checkout done for admin
          await transitionApplication(applicationId, "pending_review");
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

        if (
          app.application_status === "cancel_at_period_end" ||
          input.eventType === "subscription.expired"
        ) {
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
