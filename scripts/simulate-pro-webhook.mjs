/**
 * Simulate a signed Pro subscription.active webhook against a running app
 * OR process entitlement grant directly via service role (no HTTP).
 *
 * Does NOT charge cards. Uses Standard Webhooks + DODO_PAYMENTS_WEBHOOK_KEY.
 *
 * Usage:
 *   node scripts/simulate-pro-webhook.mjs --direct
 *   node scripts/simulate-pro-webhook.mjs --url http://localhost:3010/api/billing/webhook
 */
import fs from "node:fs";
import { createHmac, randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  const env = {};
  for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
  }
  return env;
}

function sign(body, webhookKey) {
  const msgId = `msg_sim_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
  const ts = Math.floor(Date.now() / 1000).toString();
  let secret = webhookKey;
  if (secret.startsWith("whsec_")) secret = secret.slice(6);
  const key = Buffer.from(secret, "base64");
  const sig = createHmac("sha256", key)
    .update(`${msgId}.${ts}.${body}`)
    .digest("base64");
  return {
    body,
    headers: {
      "Content-Type": "application/json",
      "webhook-id": msgId,
      "webhook-timestamp": ts,
      "webhook-signature": `v1,${sig}`,
    },
  };
}

const env = loadEnv();
const args = process.argv.slice(2);
const direct = args.includes("--direct");
const urlIdx = args.indexOf("--url");
const url = urlIdx >= 0 ? args[urlIdx + 1] : null;

const db = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY
);

const { data: profiles, error } = await db
  .from("profiles")
  .select(
    "id, paid, subscription_status, dodo_product_id, dodo_customer_id, dodo_subscription_id, subscription_plan, billing_provider, current_period_end, cancel_at_period_end, subscription_id"
  )
  .limit(5);

if (error) {
  console.error("profiles query failed", error.message);
  process.exit(1);
}

const target = profiles?.[0];
if (!target) {
  console.log(
    JSON.stringify({
      ok: false,
      reason: "No profiles row to simulate against — sign in once first",
    })
  );
  process.exit(0);
}

const before = { ...target };

const payload = {
  type: "subscription.active",
  data: {
    product_id: env.DODO_PRODUCT_ID_PRO_MONTHLY,
    subscription_id: `sub_sim_${Date.now()}`,
    customer_id: `cus_sim_${Date.now()}`,
    customer: { customer_id: `cus_sim_${Date.now()}` },
    next_billing_date: new Date(
      Date.now() + 30 * 24 * 3600 * 1000
    ).toISOString(),
    cancel_at_next_billing_date: false,
    metadata: {
      plan_key: "pro_monthly",
      supabase_user_id: target.id,
    },
  },
};

const body = JSON.stringify(payload);
const signed = sign(body, env.DODO_PAYMENTS_WEBHOOK_KEY);

if (url) {
  const res = await fetch(url, { method: "POST", headers: signed.headers, body: signed.body });
  const text = await res.text();
  console.log(
    JSON.stringify(
      {
        mode: "http",
        status: res.status,
        body: text.slice(0, 500),
        userId: target.id,
        before,
      },
      null,
      2
    )
  );
} else if (direct) {
  // Mirror grantProEntitlement
  const { error: upErr } = await db
    .from("profiles")
    .update({
      paid: true,
      billing_provider: "dodo",
      subscription_id: payload.data.subscription_id,
      dodo_customer_id: payload.data.customer.customer_id,
      dodo_subscription_id: payload.data.subscription_id,
      dodo_product_id: payload.data.product_id,
      subscription_status: "active",
      subscription_plan: "pro_monthly",
      current_period_end: payload.data.next_billing_date,
      cancel_at_period_end: false,
    })
    .eq("id", target.id);
  if (upErr) {
    console.error(upErr.message);
    process.exit(1);
  }
  const { data: after } = await db
    .from("profiles")
    .select("id, paid, subscription_status, dodo_subscription_id, subscription_plan")
    .eq("id", target.id)
    .single();

  // Revoke simulation
  await db
    .from("profiles")
    .update({
      paid: false,
      subscription_status: "cancelled",
      cancel_at_period_end: false,
    })
    .eq("id", target.id);

  const { data: revoked } = await db
    .from("profiles")
    .select("id, paid, subscription_status")
    .eq("id", target.id)
    .single();

  // Restore prior row so sandbox does not leave a real account cancelled
  const { id: _id, ...restorable } = before;
  await db.from("profiles").update(restorable).eq("id", target.id);

  console.log(
    JSON.stringify(
      {
        mode: "direct_db_mirror",
        note: "Exercised grant then revoke, then restored original profile (not a live Dodo charge)",
        userId: target.id,
        before: { paid: before.paid, subscription_status: before.subscription_status },
        afterGrant: {
          paid: after?.paid,
          subscription_status: after?.subscription_status,
          plan: after?.subscription_plan,
        },
        afterRevoke: revoked,
        restored: true,
      },
      null,
      2
    )
  );
} else {
  console.log(
    "Pass --direct to mirror grant/revoke in DB, or --url <webhookUrl> to POST signed event"
  );
}
