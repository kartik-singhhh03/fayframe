import { NextResponse } from "next/server";
import { getDodoClient } from "@/lib/billing/dodo";
import {
  grantProEntitlement,
  hasProcessedBillingEvent,
  recordBillingEvent,
  revokeProEntitlement,
} from "@/lib/billing/entitlements";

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
    const metadata = data.metadata;
    const userId = extractUserId(metadata);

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

    switch (eventType) {
      case "subscription.active":
      case "subscription.renewed":
      case "subscription.updated": {
        if (!userId) break;
        await grantProEntitlement({
          userId,
          dodoCustomerId: String(
            (data.customer as { customer_id?: string })?.customer_id ||
              data.customer_id ||
              ""
          ),
          dodoSubscriptionId: String(data.subscription_id || ""),
          dodoProductId: String(data.product_id || ""),
          plan: String(
            (metadata as Record<string, unknown> | undefined)?.plan_key || "pro"
          ),
          status: "active",
          currentPeriodEnd: (data.next_billing_date as string) || null,
          cancelAtPeriodEnd: Boolean(data.cancel_at_next_billing_date),
        });
        break;
      }
      case "subscription.cancelled":
      case "subscription.expired":
      case "subscription.failed":
      case "subscription.on_hold": {
        await revokeProEntitlement({
          userId: userId || undefined,
          dodoSubscriptionId: String(data.subscription_id || ""),
          status: eventType.split(".")[1] || "cancelled",
        });
        break;
      }
      default:
        break;
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Dodo webhook error", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Webhook failed" },
      { status: 400 }
    );
  }
}
