import { NextResponse } from "next/server";
import { getDodoClient } from "@/lib/billing/dodo";
import {
  grantProEntitlement,
  hasProcessedBillingEvent,
  recordBillingEvent,
  revokeProEntitlement,
} from "@/lib/billing/entitlements";
import { resolveDodoProductId } from "@/lib/billing/plans";
import {
  handleSponsorWebhookEvent,
  isSponsorshipWebhookPayload,
} from "@/lib/sponsors/webhook";

export const runtime = "nodejs";

function extractUserId(metadata: unknown) {
  if (!metadata || typeof metadata !== "object") return null;
  const record = metadata as Record<string, unknown>;
  const value =
    record.supabase_user_id ||
    record.user_id ||
    record.userId ||
    record.supabaseUserId;
  return typeof value === "string" ? value : null;
}

function isProProductId(productId: string) {
  const monthly = resolveDodoProductId("pro_monthly");
  const yearly = resolveDodoProductId("pro_yearly");
  return Boolean(
    productId && (productId === monthly || productId === yearly)
  );
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const webhookId = req.headers.get("webhook-id") || "";

  try {
    const client = getDodoClient();
    const event = client.webhooks.unwrap(rawBody, {
      headers: {
        "webhook-id": webhookId,
        "webhook-signature": req.headers.get("webhook-signature") || "",
        "webhook-timestamp": req.headers.get("webhook-timestamp") || "",
      },
    });

    const payload = event as unknown as {
      type?: string;
      data?: Record<string, unknown>;
    };
    const eventType = String(payload.type || "");
    const data = (payload.data || {}) as Record<string, unknown>;
    const metadata = data.metadata as Record<string, unknown> | undefined;
    const userId = extractUserId(metadata);

    // Sponsorship events NEVER grant or revoke Fayframe Pro.
    if (isSponsorshipWebhookPayload(data)) {
      const result = await handleSponsorWebhookEvent({
        eventId: webhookId,
        eventType,
        data,
        fullEvent: event,
      });
      return NextResponse.json({ received: true, kind: "sponsorship", ...result });
    }

    if (webhookId && (await hasProcessedBillingEvent(webhookId))) {
      return NextResponse.json({ ok: true, duplicate: true });
    }

    if (webhookId) {
      await recordBillingEvent({
        eventId: webhookId,
        eventType,
        payload: event,
        userId,
      });
    }

    const productId = String(data.product_id || "");
    const planKey = String(metadata?.plan_key || "");

    switch (eventType) {
      case "payment.succeeded":
      case "subscription.active":
      case "subscription.renewed":
      case "subscription.updated": {
        if (!userId) break;
        // Only Pro product IDs / plan keys may grant Pro entitlement.
        if (
          planKey !== "pro_monthly" &&
          planKey !== "pro_yearly" &&
          productId &&
          !isProProductId(productId)
        ) {
          break;
        }
        await grantProEntitlement({
          userId,
          dodoCustomerId: String(
            (data.customer as { customer_id?: string })?.customer_id ||
              data.customer_id ||
              ""
          ),
          dodoSubscriptionId: String(data.subscription_id || ""),
          dodoProductId: productId,
          plan: planKey || "pro",
          status: "active",
          currentPeriodEnd: (data.next_billing_date as string) || null,
          cancelAtPeriodEnd: Boolean(data.cancel_at_next_billing_date),
        });
        // Attribute conversion only when checkout metadata carried a campaign id.
        const promoCampaignId = metadata?.promo_campaign_id;
        if (typeof promoCampaignId === "string" && promoCampaignId) {
          try {
            const { recordPromoEvent } = await import(
              "@/lib/promo-campaigns/service"
            );
            await recordPromoEvent({
              campaignId: promoCampaignId,
              eventType: "conversion",
              userId,
              meta: { source: "dodo_webhook", eventType },
            });
          } catch {
            /* analytics must not break entitlement */
          }
        }
        break;
      }
      case "subscription.cancelled":
      case "subscription.expired":
      case "subscription.failed":
      case "subscription.on_hold":
      case "refund.succeeded":
      case "dispute.opened": {
        // Do not revoke Pro based on sponsorship subscription IDs.
        if (productId && !isProProductId(productId) && planKey === "sponsorship") {
          break;
        }
        await revokeProEntitlement({
          userId: userId || undefined,
          dodoSubscriptionId: String(data.subscription_id || ""),
          status: eventType.split(".")[1] || "cancelled",
        });
        break;
      }
      default:
        // Acknowledge unknown events without granting entitlements.
        break;
    }

    return NextResponse.json({ received: true, kind: "pro" });
  } catch (error) {
    console.error("Dodo webhook error", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Webhook failed" },
      { status: 400 }
    );
  }
}
