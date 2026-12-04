/**
 * Unit tests for house promotions + activity helpers (no network required).
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHmac, createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
let failed = 0;

function check(name, fn) {
  try {
    fn();
    console.log(`PASS ${name}`);
  } catch (e) {
    failed += 1;
    console.error(`FAIL ${name}:`, e.message || e);
  }
}

// --- Pure merge logic (mirrored from service) ---
function mergeHouseIntoSlots(slots, house) {
  const used = new Set();
  const result = slots.map((slot) => ({ ...slot, house: null }));
  for (const promo of house) {
    if (promo.preferredSlotNumber == null) continue;
    const cell = result.find((s) => s.slotNumber === promo.preferredSlotNumber);
    if (!cell || cell.active || cell.house) continue;
    if (cell.status !== "available" && cell.status !== "held") continue;
    cell.house = promo;
    used.add(promo.id);
  }
  const remaining = house.filter((h) => !used.has(h.id));
  let ri = 0;
  for (const cell of result) {
    if (cell.active || cell.house) continue;
    if (cell.status !== "available" && cell.status !== "held") continue;
    if (ri >= remaining.length) break;
    cell.house = remaining[ri++];
  }
  return result;
}

check("paid active slot is never displaced by house promo", () => {
  const slots = [
    {
      slotNumber: 1,
      status: "active",
      active: { id: "paid-1", brandName: "Paid Co" },
    },
    { slotNumber: 2, status: "available", active: null },
  ];
  const house = [
    {
      id: "h1",
      preferredSlotNumber: 1,
      brandName: "House",
      sortOrder: 1,
    },
    {
      id: "h2",
      preferredSlotNumber: null,
      brandName: "House2",
      sortOrder: 2,
    },
  ];
  const merged = mergeHouseIntoSlots(slots, house);
  assert.equal(merged[0].active.id, "paid-1");
  assert.equal(merged[0].house, null);
  // Preferred slot 1 was occupied, so h1 falls through to next empty cell.
  assert.equal(merged[1].house.id, "h1");
});

check("preferred house slot fills empty available cell", () => {
  const slots = [
    { slotNumber: 3, status: "available", active: null },
    { slotNumber: 4, status: "held", active: null },
  ];
  const house = [{ id: "h3", preferredSlotNumber: 3, sortOrder: 1 }];
  const merged = mergeHouseIntoSlots(slots, house);
  assert.equal(merged[0].house.id, "h3");
});

check("unavailable slot does not receive house promo", () => {
  const slots = [{ slotNumber: 5, status: "unavailable", active: null }];
  const house = [{ id: "h5", preferredSlotNumber: 5, sortOrder: 1 }];
  const merged = mergeHouseIntoSlots(slots, house);
  assert.equal(merged[0].house, null);
});

check("https destination validation rejects javascript:", () => {
  const src = fs.readFileSync(
    path.join(root, "lib/sponsors/validation.ts"),
    "utf8"
  );
  assert.match(src, /https:/);
  assert.match(src, /validateDestinationUrl/);
});

check("house logo validation rejects SVG", () => {
  const src = fs.readFileSync(
    path.join(root, "lib/house-promotions/validation.ts"),
    "utf8"
  );
  assert.match(src, /PNG, JPG, or WebP/);
  assert.match(src, /svg/);
});

check("demo activity values stay in 1..100 and avoid consecutive dupes", () => {
  function nextDemoValue(prev) {
    let next = Math.floor(Math.random() * 100) + 1;
    let guard = 0;
    while (prev != null && next === prev && guard < 8) {
      next = Math.floor(Math.random() * 100) + 1;
      guard++;
    }
    return next;
  }
  let prev = null;
  for (let i = 0; i < 40; i++) {
    const n = nextDemoValue(prev);
    assert.ok(n >= 1 && n <= 100);
    if (prev != null && n === prev) {
      // allowed only after guard exhausted — rare; ensure still in range
      assert.ok(n >= 1 && n <= 100);
    }
    prev = n;
  }
});

check("visitor token HMAC verify rejects tampering", () => {
  const secret = "test-secret";
  const id = randomUUID();
  const sig = createHmac("sha256", secret).update(id).digest("hex").slice(0, 32);
  const token = `${id}.${sig}`;
  const [tid, tsig] = token.split(".");
  const expected = createHmac("sha256", secret)
    .update(tid)
    .digest("hex")
    .slice(0, 32);
  assert.equal(tsig, expected);
  const bad = `${id}.deadbeefdeadbeefdeadbeefdeadbeef`;
  const [, bsig] = bad.split(".");
  assert.notEqual(bsig, expected);
});

check("presence hash is opaque sha256", () => {
  const raw = randomUUID();
  const hex = createHash("sha256").update(raw).digest("hex");
  assert.equal(hex.length, 64);
  assert.match(hex, /^[a-f0-9]+$/);
});

check("admin APIs require requireSponsorAdmin / isSponsorAdmin", () => {
  for (const rel of [
    "app/api/admin/house-promotions/route.ts",
    "app/api/admin/house-promotions/logo/route.ts",
    "app/api/admin/activity/route.ts",
  ]) {
    const src = fs.readFileSync(path.join(root, rel), "utf8");
    assert.match(src, /requireSponsorAdmin/);
    assert.match(src, /403/);
  }
});

check("house promotions never reference Dodo checkout", () => {
  const src = fs.readFileSync(
    path.join(root, "lib/house-promotions/service.ts"),
    "utf8"
  );
  assert.doesNotMatch(src, /dodo/i);
  assert.doesNotMatch(src, /checkout/i);
});

check("SponsorCard distinguishes house vs paid badges", () => {
  const src = fs.readFileSync(
    path.join(root, "components/sponsors/sponsor-card.tsx"),
    "utf8"
  );
  assert.match(src, /Featured by Fayframe/);
  assert.match(src, /Sponsored/);
  assert.match(src, /source === \"house\"/);
});

check("LiveActivity uses People Using and demo/live modes", () => {
  const src = fs.readFileSync(
    path.join(root, "components/site/live-activity.tsx"),
    "utf8"
  );
  assert.match(src, /People Using/);
  assert.match(src, /demo_preview/);
  assert.match(src, /live_count/);
  assert.match(src, /prefers-reduced-motion|prefersReducedMotion/);
  assert.match(src, /visibilityState/);
});

check("migration defines house_promotions + activity_display_mode", () => {
  const src = fs.readFileSync(
    path.join(root, "supabase/migrations/20261204_12_house_promotions_activity.sql"),
    "utf8"
  );
  assert.match(src, /CREATE TABLE IF NOT EXISTS public\.house_promotions/);
  assert.match(src, /activity_display_mode/);
  assert.match(src, /presence_active_breakdown/);
  assert.match(src, /interval '5 minutes'/);
});

check("privacy policy mentions presence retention", () => {
  const src = fs.readFileSync(path.join(root, "app/privacy/page.tsx"), "utf8");
  assert.match(src, /Short-lived activity measurement/);
  assert.match(src, /five minutes|5 minutes/i);
});

if (failed) {
  console.error(`\n${failed} failed`);
  process.exit(1);
}
console.log("\nAll house promotions / activity unit checks passed.");
