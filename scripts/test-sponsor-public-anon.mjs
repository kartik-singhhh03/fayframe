/**
 * Real anon-key tests for sponsor_public_active + private leakage.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { createClient } from "@supabase/supabase-js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
const { Client } = require("pg");

const env = {};
for (const line of fs.readFileSync(path.join(root, ".env.local"), "utf8").split(/\r?\n/)) {
  const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}

const results = [];
function record(id, status, detail = "") {
  results.push({ id, status, detail });
  console.log(`[${status}] ${id}${detail ? " — " + detail : ""}`);
}

const anon = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const pg = new Client({
  connectionString: env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});
await pg.connect();

// Seed one active public sponsor + one pending private (idempotent cleanup tags)
const stamp = `anon-sec-${Date.now()}`;
const { data: slot } = await admin
  .from("sponsor_slots")
  .select("id,slot_number")
  .eq("slot_number", 12)
  .maybeSingle();

if (!slot) {
  record("seed_slot", "FAIL", "slot 12 missing");
  await pg.end();
  process.exit(1);
}

// Restore slot after test
const { data: priorSlot } = await admin
  .from("sponsor_slots")
  .select("status,current_application_id,held_until")
  .eq("id", slot.id)
  .maybeSingle();

const { data: activeApp, error: activeErr } = await admin
  .from("sponsor_applications")
  .insert({
    contact_email: `${stamp}@example.com`,
    brand_name: "AnonTest",
    tagline: "Public allow",
    destination_url: "https://example.com/sponsor",
    logo_public_url: "https://example.com/logo.png",
    slot_id: slot.id,
    slot_number: slot.slot_number,
    currency: "USD",
    recurring_amount_minor: 599,
    intro_amount_minor: 399,
    application_status: "active",
    approved_at: new Date().toISOString(),
    campaign_start: new Date(Date.now() - 60_000).toISOString(),
    campaign_end: new Date(Date.now() + 7 * 86400_000).toISOString(),
    additional_notes: "PRIVATE_NOTE_SHOULD_NOT_LEAK",
  })
  .select("id")
  .single();

if (activeErr || !activeApp) {
  record("seed_active", "FAIL", activeErr?.message || "no row");
  await pg.end();
  process.exit(1);
}

const { data: pendingApp } = await admin
  .from("sponsor_applications")
  .insert({
    contact_email: `pending-${stamp}@example.com`,
    brand_name: "PendingX",
    tagline: "Not public",
    destination_url: "https://example.com/pending",
    logo_public_url: "https://example.com/pending.png",
    slot_number: 11,
    currency: "USD",
    recurring_amount_minor: 599,
    intro_amount_minor: 399,
    application_status: "pending_review",
    access_token_hash: "deadbeef".repeat(8),
  })
  .select("id")
  .single();

await admin
  .from("sponsor_slots")
  .update({
    status: "active",
    current_application_id: activeApp.id,
    held_until: null,
  })
  .eq("id", slot.id);

try {
  // View read
  const view = await anon
    .from("sponsor_public_active")
    .select("id,slot_number,brand_name,tagline,logo_public_url,destination_url")
    .eq("id", activeApp.id);
  record(
    "anon_read_active_via_view",
    !view.error && (view.data || []).some((r) => r.id === activeApp.id) ? "PASS" : "FAIL",
    view.error?.message || `rows=${view.data?.length ?? 0}`
  );

  // Sensitive columns on view
  const badView = await anon.from("sponsor_public_active").select("contact_email").limit(1);
  record(
    "anon_cannot_select_email_on_view",
    Boolean(badView.error) ? "PASS" : "FAIL",
    badView.error?.message || "email selectable"
  );

  // Pending not in view
  const pendingInView = await anon
    .from("sponsor_public_active")
    .select("id")
    .eq("id", pendingApp.id);
  record(
    "anon_cannot_see_pending_in_view",
    !pendingInView.error && (pendingInView.data || []).length === 0 ? "PASS" : "FAIL",
    pendingInView.error?.message || `rows=${pendingInView.data?.length ?? 0}`
  );

  // Direct table: pending must not return
  const pendingDirect = await anon
    .from("sponsor_applications")
    .select("id,brand_name,contact_email")
    .eq("id", pendingApp.id);
  record(
    "anon_cannot_read_pending_direct",
    (pendingDirect.data || []).length === 0 ? "PASS" : "FAIL",
    pendingDirect.error?.message || `rows=${pendingDirect.data?.length ?? 0}`
  );

  // Direct sensitive columns denied by column grants
  const emailCol = await anon
    .from("sponsor_applications")
    .select("contact_email")
    .eq("id", activeApp.id);
  record(
    "anon_cannot_read_contact_email",
    Boolean(emailCol.error) || (emailCol.data || []).every((r) => r.contact_email == null)
      ? "PASS"
      : "FAIL",
    emailCol.error?.message || JSON.stringify(emailCol.data)
  );

  const tokenCol = await anon
    .from("sponsor_applications")
    .select("access_token_hash")
    .eq("id", pendingApp.id);
  record(
    "anon_cannot_read_access_token_hash",
    Boolean(tokenCol.error) ? "PASS" : "FAIL",
    tokenCol.error?.message || JSON.stringify(tokenCol.data)
  );

  const privatePath = await anon
    .from("sponsor_applications")
    .select("logo_private_path")
    .eq("id", activeApp.id);
  record(
    "anon_cannot_read_private_path",
    Boolean(privatePath.error) ? "PASS" : "FAIL",
    privatePath.error?.message || JSON.stringify(privatePath.data)
  );

  const payments = await anon.from("sponsor_payments").select("id").limit(5);
  record(
    "anon_cannot_read_payments",
    Boolean(payments.error) || (payments.data || []).length === 0 ? "PASS" : "FAIL",
    payments.error?.message || `rows=${payments.data?.length ?? 0}`
  );

  const subs = await anon.from("sponsor_subscriptions").select("id").limit(5);
  record(
    "anon_cannot_read_subscriptions",
    Boolean(subs.error) || (subs.data || []).length === 0 ? "PASS" : "FAIL",
    subs.error?.message || `rows=${subs.data?.length ?? 0}`
  );

  const writeApp = await anon.from("sponsor_applications").insert({
    contact_email: "hack@example.com",
    brand_name: "Hack",
    tagline: "Nope",
    destination_url: "https://example.com",
    currency: "USD",
    recurring_amount_minor: 1,
    intro_amount_minor: 1,
    application_status: "active",
  });
  record(
    "anon_cannot_insert_applications",
    Boolean(writeApp.error) ? "PASS" : "FAIL",
    writeApp.error?.message || "insert succeeded"
  );

  const writeSlot = await anon
    .from("sponsor_slots")
    .update({ status: "unavailable" })
    .eq("id", slot.id);
  record(
    "anon_cannot_update_slots",
    Boolean(writeSlot.error) ? "PASS" : "FAIL",
    writeSlot.error?.message || "update succeeded"
  );

  // SET ROLE anon view probe
  try {
    await pg.query("BEGIN");
    await pg.query("SET LOCAL ROLE anon");
    const r = await pg.query(
      "SELECT id, brand_name FROM public.sponsor_public_active WHERE id = $1",
      [activeApp.id]
    );
    record(
      "set_role_anon_view",
      r.rows.length === 1 ? "PASS" : "FAIL",
      `rows=${r.rows.length}`
    );
    await pg.query("COMMIT");
  } catch (e) {
    record("set_role_anon_view", "FAIL", e.message);
    try {
      await pg.query("ROLLBACK");
    } catch {
      /* ignore */
    }
  }

  // Invoker option
  const opt = await pg.query(`
    SELECT COALESCE(
      (SELECT option_value FROM pg_options_to_table(c.reloptions)
       WHERE option_name = 'security_invoker'),
      'false'
    ) AS security_invoker
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname = 'sponsor_public_active'
  `);
  record(
    "security_invoker_true",
    opt.rows[0]?.security_invoker === "true" ? "PASS" : "FAIL",
    `security_invoker=${opt.rows[0]?.security_invoker}`
  );
} finally {
  // Cleanup seed
  await admin.from("sponsor_applications").delete().eq("id", activeApp.id);
  if (pendingApp?.id) {
    await admin.from("sponsor_applications").delete().eq("id", pendingApp.id);
  }
  await admin
    .from("sponsor_slots")
    .update({
      status: priorSlot?.status || "available",
      current_application_id: priorSlot?.current_application_id || null,
      held_until: priorSlot?.held_until || null,
    })
    .eq("id", slot.id);
  await pg.end();
}

const failed = results.filter((r) => r.status === "FAIL").length;
console.log(JSON.stringify({ failed, results }, null, 2));
process.exit(failed ? 1 : 0);
