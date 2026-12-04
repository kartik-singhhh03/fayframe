import { test, expect } from "@playwright/test";
import { createHash, randomBytes, timingSafeEqual } from "crypto";

/**
 * Browser-independent crypto assertions executed in Playwright runner
 * (complements scripts/test-sponsorship.mjs). Not a Dodo sandbox test.
 */
test("sponsor access token hashing properties", () => {
  const raw = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(raw, "utf8").digest("hex");
  expect(hash).toHaveLength(64);
  expect(hash).not.toEqual(raw);

  const a = Buffer.from(hash, "utf8");
  const b = Buffer.from(
    createHash("sha256").update(raw, "utf8").digest("hex"),
    "utf8"
  );
  expect(timingSafeEqual(a, b)).toBe(true);

  const wrong = Buffer.from(
    createHash("sha256").update("nope", "utf8").digest("hex"),
    "utf8"
  );
  expect(a.length === wrong.length && timingSafeEqual(a, wrong)).toBe(false);
});
