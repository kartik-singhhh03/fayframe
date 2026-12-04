/**
 * Showcase inventory + seasonal theme unit checks.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function countAvailableShowcaseSlots(slots) {
  return slots.filter(
    (slot) => !slot.active && !slot.house && slot.status === "available"
  ).length;
}

function resolveActiveSeasonalTheme(config, now = new Date(), opts = {}) {
  if (!config.enabled || config.theme === "none") return "none";
  if (opts.isMobile === true && !config.showMobile) return "none";
  if (opts.isMobile === false && !config.showDesktop) return "none";
  const t = now.getTime();
  if (config.startsAt) {
    const start = Date.parse(config.startsAt);
    if (!Number.isFinite(start) || t < start) return "none";
  }
  if (config.endsAt) {
    const end = Date.parse(config.endsAt);
    if (!Number.isFinite(end) || t >= end) return "none";
  }
  return config.theme;
}

// Inventory: paid + house occupy slots; held not bookable for count
assert.equal(
  countAvailableShowcaseSlots([
    { status: "available", active: null, house: null },
    { status: "available", active: { id: "p1" }, house: null },
    { status: "available", active: null, house: { id: "h1" } },
    { status: "held", active: null, house: null },
    { status: "available", active: null, house: null },
  ]),
  2
);

// Seasonal defaults off
assert.equal(
  resolveActiveSeasonalTheme({
    theme: "christmas",
    enabled: false,
    startsAt: null,
    endsAt: null,
    showDesktop: true,
    showMobile: true,
  }),
  "none"
);

const mid = new Date("2026-12-20T12:00:00.000Z");
assert.equal(
  resolveActiveSeasonalTheme(
    {
      theme: "christmas",
      enabled: true,
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2027-01-05T00:00:00.000Z",
      showDesktop: true,
      showMobile: true,
    },
    mid
  ),
  "christmas"
);

assert.equal(
  resolveActiveSeasonalTheme(
    {
      theme: "christmas",
      enabled: true,
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2026-12-10T00:00:00.000Z",
      showDesktop: true,
      showMobile: true,
    },
    mid
  ),
  "none",
  "expired window"
);

assert.equal(
  resolveActiveSeasonalTheme(
    {
      theme: "diwali",
      enabled: true,
      startsAt: null,
      endsAt: null,
      showDesktop: true,
      showMobile: false,
    },
    mid,
    { isMobile: true }
  ),
  "none"
);

const showcase = readFileSync(
  join(root, "components/sponsors/sponsor-showcase.tsx"),
  "utf8"
);
assert.match(showcase, /Your product deserves to be seen/);
assert.match(showcase, /Get your brand featured/);
assert.match(showcase, /SeasonalDecor/);

const css = readFileSync(join(root, "app/globals.css"), "utf8");
assert.match(css, /ff-sponsor-card__outline/);
assert.match(css, /ff-seasonal/);
assert.match(css, /prefers-reduced-motion/);

const card = readFileSync(
  join(root, "components/sponsors/sponsor-card.tsx"),
  "utf8"
);
assert.match(card, /ff-sponsor-card--paid/);
assert.match(card, /Featured by Fayframe/);

console.log("test-sponsor-showcase: ok");
