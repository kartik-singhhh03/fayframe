/**
 * Service-role E2E for house promotions (no Dodo). Requires migration applied.
 */
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";
import assert from "node:assert/strict";

const env = {};
for (const line of fs.readFileSync(".env.local", "utf8").split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith("#")) continue;
  const i = t.indexOf("=");
  if (i > 0) env[t.slice(0, i).trim()] = t.slice(i + 1).trim();
}

const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const brand = `QA House ${Date.now()}`;
const { data: created, error } = await sb
  .from("house_promotions")
  .insert({
    brand_name: brand,
    tagline: "Internal Fayframe feature",
    destination_url: "https://fayframe.com/studio",
    logo_path: "house/qa/placeholder.png",
    logo_public_url: "https://fayframe.com/placeholder-logo.png",
    status: "active",
    preferred_slot_number: null,
    sort_order: 1,
  })
  .select("*")
  .single();

assert.ifError(error);
assert.ok(created?.id);
console.log("PASS create active house promotion", created.id);

const { data: draft, error: dErr } = await sb
  .from("house_promotions")
  .insert({
    brand_name: `${brand} Draft`,
    tagline: "Should stay hidden",
    destination_url: "https://fayframe.com",
    logo_path: "house/qa/draft.png",
    logo_public_url: "https://fayframe.com/placeholder-logo.png",
    status: "draft",
    sort_order: 2,
  })
  .select("*")
  .single();
assert.ifError(dErr);

const { data: publicList, error: pErr } = await sb.rpc("house_promotions_public_list");
assert.ifError(pErr);
const ids = (publicList || []).map((r) => r.id);
assert.ok(ids.includes(created.id), "active promo visible in public RPC");
assert.ok(!ids.includes(draft.id), "draft promo hidden from public RPC");
console.log("PASS public list hides draft, shows active");

// Scheduled future — hidden
const future = new Date(Date.now() + 86400000).toISOString();
const { data: sched, error: sErr } = await sb
  .from("house_promotions")
  .insert({
    brand_name: `${brand} Sched`,
    tagline: "Future",
    destination_url: "https://fayframe.com",
    logo_path: "house/qa/sched.png",
    logo_public_url: "https://fayframe.com/placeholder-logo.png",
    status: "scheduled",
    starts_at: future,
    sort_order: 3,
  })
  .select("*")
  .single();
assert.ifError(sErr);
const { data: public2 } = await sb.rpc("house_promotions_public_list");
assert.ok(!(public2 || []).some((r) => r.id === sched.id));
console.log("PASS future scheduled promo hidden");

// Pause active
const { error: pauseErr } = await sb
  .from("house_promotions")
  .update({ status: "paused" })
  .eq("id", created.id);
assert.ifError(pauseErr);
const { data: public3 } = await sb.rpc("house_promotions_public_list");
assert.ok(!(public3 || []).some((r) => r.id === created.id));
console.log("PASS paused promo hidden");

// Cleanup QA rows
await sb
  .from("house_promotions")
  .delete()
  .in("id", [created.id, draft.id, sched.id]);
console.log("PASS cleanup");

// Presence breakdown
const { data: br, error: brErr } = await sb.rpc("presence_active_breakdown");
if (brErr) {
  console.log("BLOCKED presence_active_breakdown", brErr.message);
} else {
  const row = Array.isArray(br) ? br[0] : br;
  assert.ok(row && typeof row.total === "number");
  console.log("PASS presence_active_breakdown", row);
}

// Admin API unauthenticated
const base = env.APP_BASE_URL || env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:3010";
const unauth = await fetch(`${base}/api/admin/house-promotions`);
assert.equal(unauth.status, 403);
const unauthAct = await fetch(`${base}/api/admin/activity`);
assert.equal(unauthAct.status, 403);
console.log("PASS admin APIs reject anonymous (403)");

console.log("\nHouse promotions DB E2E passed.");
