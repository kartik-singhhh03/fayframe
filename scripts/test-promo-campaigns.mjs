/**
 * Promotional campaign unit checks (no live payments, no fake social proof).
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

const migration = "supabase/migrations/20261205_00_promo_campaigns.sql";
assert.equal(existsSync(join(root, migration)), true);
const sql = read(migration);
assert.match(sql, /promo_campaigns/);
assert.match(sql, /promo_campaign_events/);
assert.match(sql, /promo_campaigns_one_active_placement/);
assert.match(sql, /promo_campaigns_public_active/);
assert.match(sql, /active_pro_subscribers/);

const validation = read("lib/promo-campaigns/validation.ts");
assert.match(validation, /FAYFRAMEFIRST/);
assert.match(validation, /sponsorship-only/i);

const gate = read("lib/promo-campaigns/discount-gate.ts");
assert.match(gate, /discount_verified/);
assert.match(gate, /canPublishCampaign/);

const metrics = read("lib/promo-campaigns/purchase-metrics.ts");
assert.match(metrics, /live_mode/);
assert.match(metrics, /Never invent/);
assert.doesNotMatch(metrics, /Math\.random/);

const service = read("lib/promo-campaigns/service.ts");
assert.match(service, /expireDueCampaigns/);
assert.match(service, /getPublicActiveCampaign/);
assert.match(service, /recordPromoEvent/);

const checkout = read("app/api/billing/checkout/route.ts");
assert.match(checkout, /campaignId/);
assert.match(checkout, /discount_codes/);
assert.match(checkout, /evaluateDiscountGate/);
assert.doesNotMatch(checkout, /body\.discount/);

const banner = read("components/promo/promo-banner.tsx");
assert.match(banner, /prefers-reduced-motion/);
assert.match(banner, /ff_promo_dismiss_/);
assert.match(banner, /\/studio/);

const admin = read("components/admin/admin-promotions-client.tsx");
assert.match(admin, /Verify discount/);
assert.match(admin, /FAYFRAMEFIRST/);

const nav = read("components/admin/admin-nav.tsx");
assert.match(nav, /\/admin\/promotions/);

const apiAdmin = read("app/api/admin/promotions/route.ts");
assert.match(apiAdmin, /requireSponsorAdmin/);

const envExample = read(".env.example");
assert.match(envExample, /DODO_LIVE_CHECKOUT_ENABLED=false/);
assert.match(envExample, /DODO_SPONSOR_LIVE_ENABLED=false/);

console.log("test-promo-campaigns: ok");
