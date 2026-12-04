/**
 * Hobby cron + DB-time hold/visibility smoke tests (no network).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8"));
const migration = readFileSync(
  join(root, "supabase/migrations/20261204_08_hobby_cron_db_time.sql"),
  "utf8"
);
const housekeepingRoute = readFileSync(
  join(root, "app/api/cron/housekeeping/route.ts"),
  "utf8"
);
const serviceTs = readFileSync(join(root, "lib/sponsors/service.ts"), "utf8");
const webhookTs = readFileSync(join(root, "lib/sponsors/webhook.ts"), "utf8");
const presenceSql = readFileSync(
  join(root, "supabase/migrations/20261204_03_presence_sessions.sql"),
  "utf8"
);

assert.ok(Array.isArray(vercel.crons), "vercel.crons present");
assert.equal(vercel.crons.length, 1, "exactly one cron");
assert.equal(vercel.crons[0].path, "/api/cron/housekeeping");
assert.equal(vercel.crons[0].schedule, "0 4 * * *");
assert.doesNotMatch(JSON.stringify(vercel.crons), /0 \* \* \* \*/, "no hourly cron");
assert.doesNotMatch(JSON.stringify(vercel.crons), /\/\*|\*\/\d/, "no sub-daily cron");

assert.match(housekeepingRoute, /assertCronAuthorized/);
assert.match(housekeepingRoute, /runHousekeeping/);
assert.match(housekeepingRoute, /maxDuration = 60/);

assert.match(migration, /sponsor_release_expired_holds/);
assert.match(migration, /sponsor_run_housekeeping/);
assert.match(migration, /campaign_end > now\(\)/);
assert.match(migration, /held_until <= now\(\)/);
assert.match(migration, /pg_try_advisory_xact_lock/);

assert.match(serviceTs, /effectiveSlotStatus/);
assert.match(serviceTs, /isPubliclyEligibleApp/);
assert.match(webhookTs, /slot_conflict_refund/);
assert.match(webhookTs, /refund_status/);
assert.match(presenceSql, /last_seen >= now\(\) - interval/);

/** Mirror of effectiveSlotStatus */
function effectiveSlotStatus(input) {
  const nowMs = input.nowMs ?? Date.now();
  if (input.status === "held") {
    if (!input.heldUntil) return "available";
    const until = Date.parse(input.heldUntil);
    if (!Number.isFinite(until) || until <= nowMs) return "available";
    return "held";
  }
  return input.status;
}

const now = Date.parse("2026-12-04T12:00:00.000Z");
assert.equal(
  effectiveSlotStatus({
    status: "held",
    heldUntil: "2026-12-04T11:59:00.000Z",
    nowMs: now,
  }),
  "available",
  "expired hold → available"
);
assert.equal(
  effectiveSlotStatus({
    status: "held",
    heldUntil: "2026-12-04T12:10:00.000Z",
    nowMs: now,
  }),
  "held",
  "active hold stays held"
);
assert.equal(
  effectiveSlotStatus({ status: "active", heldUntil: null, nowMs: now }),
  "active"
);

function isPubliclyEligibleApp(row, nowMs) {
  if (row.application_status !== "active") return false;
  if (!row.logo_public_url) return false;
  if (row.campaign_end) {
    const end = Date.parse(row.campaign_end);
    if (Number.isFinite(end) && end <= nowMs) return false;
  }
  return true;
}

assert.equal(
  isPubliclyEligibleApp(
    {
      application_status: "active",
      logo_public_url: "https://x/y.png",
      campaign_end: "2026-12-04T11:00:00.000Z",
    },
    now
  ),
  false,
  "expired campaign hidden without cron"
);
assert.equal(
  isPubliclyEligibleApp(
    {
      application_status: "paused",
      logo_public_url: "https://x/y.png",
      campaign_end: null,
    },
    now
  ),
  false,
  "paused hidden immediately"
);
assert.equal(
  isPubliclyEligibleApp(
    {
      application_status: "active",
      logo_public_url: "https://x/y.png",
      campaign_end: "2026-12-05T00:00:00.000Z",
    },
    now
  ),
  true
);

console.log("hobby cron smoke ok");
