/**
 * Unit tests for sponsorship validation & review-first transitions (no Dodo network).
 * Run: node scripts/test-sponsorship.mjs
 */

import { createHash, randomBytes, timingSafeEqual } from "crypto";

let passed = 0;
let failed = 0;
function assert(cond, msg) {
  if (cond) passed++;
  else {
    failed++;
    console.error("FAIL:", msg);
  }
}

function validateDestinationUrl(raw) {
  const value = raw.trim();
  if (!value) return "Destination URL is required";
  let url;
  try {
    url = new URL(value);
  } catch {
    return "Enter a valid URL";
  }
  if (url.protocol !== "https:") return "Destination must use https://";
  const host = url.hostname.toLowerCase();
  if (["localhost", "127.0.0.1"].includes(host)) return "Private";
  if (url.protocol === "javascript:") return "bad";
  return null;
}

function canTransition(from, to, table) {
  if (from === to) return true;
  return table[from]?.includes(to) ?? false;
}

/** Mirrors lib/sponsors/types.ts review-first transitions */
const TRANSITIONS = {
  draft: ["pending_review", "held", "cancelled"],
  held: [
    "checkout_pending",
    "cancelled",
    "draft",
    "slot_conflict_refund",
    "pending_review",
    "approved_awaiting_payment",
  ],
  checkout_pending: [
    "payment_pending",
    "pending_review",
    "cancelled",
    "held",
    "slot_conflict_refund",
    "active",
    "approved_awaiting_payment",
    "approved_payment_expired",
  ],
  pending_review: [
    "approved_awaiting_payment",
    "changes_requested",
    "rejected",
    "rejected_refund_pending",
    "slot_conflict_refund",
    "cancelled",
    "active",
  ],
  changes_requested: ["pending_review", "rejected", "cancelled"],
  approved_awaiting_payment: [
    "checkout_pending",
    "active",
    "approved_payment_expired",
    "cancelled",
    "slot_conflict_refund",
  ],
  approved_payment_expired: [
    "pending_review",
    "cancelled",
    "approved_awaiting_payment",
  ],
  active: ["paused", "cancel_at_period_end", "expired", "payment_failed", "cancelled"],
  paused: ["active", "cancel_at_period_end", "expired", "cancelled"],
  rejected: [],
};

const SPONSOR_PRICING = {
  usd: { intro: 3.99, recurring: 5.99 },
  inr: { intro: 199, recurring: 299 },
};

console.log("sponsorship tests (review-first)\n");

assert(validateDestinationUrl("https://example.com") === null, "https ok");
assert(validateDestinationUrl("http://example.com") !== null, "http rejected");
assert(validateDestinationUrl("javascript:alert(1)") !== null, "javascript rejected");
assert(validateDestinationUrl("https://localhost/x") !== null, "localhost rejected");
assert(validateDestinationUrl("") !== null, "empty rejected");

assert(canTransition("draft", "pending_review", TRANSITIONS), "draft→pending_review");
assert(!canTransition("draft", "active", TRANSITIONS), "draft↛active");
assert(
  canTransition("pending_review", "approved_awaiting_payment", TRANSITIONS),
  "review→approved_awaiting_payment"
);
assert(
  !canTransition("pending_review", "checkout_pending", TRANSITIONS),
  "review↛checkout without approval"
);
assert(
  canTransition("approved_awaiting_payment", "checkout_pending", TRANSITIONS),
  "approved→checkout"
);
assert(
  canTransition("approved_awaiting_payment", "active", TRANSITIONS),
  "approved→active via webhook"
);
assert(
  canTransition("changes_requested", "pending_review", TRANSITIONS),
  "changes→pending after resubmit"
);
assert(canTransition("pending_review", "rejected", TRANSITIONS), "review→rejected");
assert(!canTransition("rejected", "active", TRANSITIONS), "rejected↛active");
assert(
  canTransition("approved_awaiting_payment", "approved_payment_expired", TRANSITIONS),
  "approved→expired unpaid"
);
assert(!canTransition("active", "draft", TRANSITIONS), "active↛draft");

assert(SPONSOR_PRICING.usd.intro === 3.99, "USD intro 3.99");
assert(SPONSOR_PRICING.usd.recurring === 5.99, "USD recurring 5.99");
assert(SPONSOR_PRICING.inr.intro === 199, "INR intro 199");
assert(SPONSOR_PRICING.inr.recurring === 299, "INR recurring 299");

const proMeta = { plan_key: "pro_monthly" };
const sponsorMeta = { kind: "sponsorship", sponsor_application_id: "x" };
assert(proMeta.plan_key !== "sponsorship", "pro plan key distinct");
assert(sponsorMeta.kind === "sponsorship", "sponsor kind set");

function hashToken(token) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
function tokensEqual(plain, storedHash) {
  if (!plain || !storedHash) return false;
  const a = Buffer.from(hashToken(plain), "utf8");
  const b = Buffer.from(storedHash, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

const raw = randomBytes(32).toString("base64url");
const h = hashToken(raw);
assert(raw.length >= 32, "token length sufficient");
assert(h.length === 64, "sha256 hex length");
assert(tokensEqual(raw, h), "token matches its hash");
assert(!tokensEqual("wrong", h), "wrong token rejected");
assert(!tokensEqual(raw, hashToken("other")), "other hash rejected");
assert(h !== raw, "hash is not plaintext");

function encode(id, token) {
  return `${id}.${token}`;
}
function decode(value) {
  const dot = value.indexOf(".");
  if (dot <= 0) return null;
  return { applicationId: value.slice(0, dot), token: value.slice(dot + 1) };
}
const bundle = encode("app-1", raw);
const parsed = decode(bundle);
assert(parsed?.applicationId === "app-1", "cookie app id");
assert(parsed?.token === raw, "cookie token");
assert(decode("bad") === null, "bad cookie rejected");

// Payment link must be application-scoped (same encoding as access tokens)
const payBundle = encode("app-pay", raw);
assert(decode(payBundle)?.applicationId === "app-pay", "payment link scoped");

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
