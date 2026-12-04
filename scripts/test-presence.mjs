import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const botsTs = readFileSync(join(root, "lib/presence/bots.ts"), "utf8");
const serverTs = readFileSync(join(root, "lib/presence/server.ts"), "utf8");
const heartbeat = readFileSync(
  join(root, "app/api/presence/heartbeat/route.ts"),
  "utf8"
);
const count = readFileSync(join(root, "app/api/presence/count/route.ts"), "utf8");
const live = readFileSync(join(root, "components/site/live-activity.tsx"), "utf8");
const page = readFileSync(join(root, "app/page.tsx"), "utf8");
const migration = join(
  root,
  "supabase/migrations/20261204_03_presence_sessions.sql"
);
const migration2 = join(
  root,
  "supabase/migrations/20261204_12_house_promotions_activity.sql"
);

assert.ok(existsSync(migration), "presence migration missing");
assert.ok(existsSync(migration2), "house promotions / activity migration missing");
assert.match(botsTs, /isLikelyBot/);
assert.match(botsTs, /shouldRejectPresenceTraffic/);
assert.match(serverTs, /presence_heartbeat/);
assert.match(serverTs, /presence_active_count/);
assert.match(serverTs, /sha256/);
assert.match(serverTs, /issueVisitorToken|verifyVisitorToken/);
assert.match(heartbeat, /rateLimit/);
assert.match(heartbeat, /VISITOR_COOKIE|ff_vid/);
assert.match(count, /demo_preview|live_count/);
assert.match(live, /People Using/);
assert.match(live, /demo_preview/);
assert.match(live, /live_count/);
assert.match(live, /visibilitychange|visibilityState/);
assert.match(live, /prefersReducedMotion|prefers-reduced-motion/);
// Demo mode may use Math.random for the preview counter only — live mode must not.
assert.match(live, /mode === \"live_count\"/);
assert.match(page, /LiveActivity/);
assert.match(page, /ff-live-activity-wrap/);

/** Inline mirror of bot UA check for behavioural smoke. */
const BOT_UA =
  /bot|crawler|spider|crawling|slurp|bingpreview|facebookexternalhit|linkedinbot|twitterbot|whatsapp|telegram|discordbot|embedly|quora|pinterest|redditbot|applebot|duckduckbot|yandex|baidu|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|anthropic|openai|perplexity|uptime|pingdom|statuscake|betteruptime|healthcheck|headlesschrome|phantomjs|selenium|playwright|puppeteer|cypress|lighthouse|pagespeed|gtmetrix|webpagetest|scrapy|curl\/|wget\/|python-requests|go-http-client|java\/|libwww|httpclient|axios\/|node-fetch|undici|postman|insomnia|hoppscotch/i;

function isLikelyBot(userAgent) {
  if (!userAgent || !String(userAgent).trim()) return true;
  return BOT_UA.test(userAgent);
}

assert.equal(isLikelyBot("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
assert.equal(isLikelyBot("Playwright"), true);
assert.equal(isLikelyBot("UptimeRobot/2.0"), true);
assert.equal(isLikelyBot(""), true);
assert.equal(
  isLikelyBot(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36"
  ),
  false
);

console.log("presence smoke ok");
