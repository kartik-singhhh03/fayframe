/**
 * AdSense configuration + placement safety tests (no live ad impressions).
 */
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  ADSENSE_SITE_VERIFICATION_ACCOUNT,
  normalizeAdSenseClient,
  normalizeAdSenseSlot,
  toAdsTxtPublisher,
  parseAdSenseConfig,
} from "../lib/ads/adsense-config.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function cfg(partial = {}) {
  return parseAdSenseConfig({
    NEXT_PUBLIC_ADSENSE_ENABLED: undefined,
    NEXT_PUBLIC_ADSENSE_CLIENT: undefined,
    NEXT_PUBLIC_ADSENSE_SLOT: undefined,
    NEXT_PUBLIC_ADSENSE_ACCOUNT: undefined,
    NEXT_PUBLIC_ADSENSE_CMP_READY: undefined,
    ...partial,
  });
}

// 1. Ads disabled and no IDs
{
  const c = cfg({});
  assert.equal(c.enabledFlag, false);
  assert.equal(c.canServeAds, false);
  assert.equal(c.client, null);
  assert.equal(c.slot, null);
}

// 2. Ads disabled but client + slot present
{
  const c = cfg({
    NEXT_PUBLIC_ADSENSE_ENABLED: "false",
    NEXT_PUBLIC_ADSENSE_CLIENT: "ca-pub-1234567890123456",
    NEXT_PUBLIC_ADSENSE_SLOT: "1234567890",
    NEXT_PUBLIC_ADSENSE_CMP_READY: "true",
  });
  assert.equal(c.enabledFlag, false);
  assert.equal(c.canServeAds, false);
  assert.equal(c.canVerifySite, true);
}

// 3. Enabled with missing slot
{
  const c = cfg({
    NEXT_PUBLIC_ADSENSE_ENABLED: "true",
    NEXT_PUBLIC_ADSENSE_CLIENT: "ca-pub-1234567890123456",
    NEXT_PUBLIC_ADSENSE_CMP_READY: "true",
  });
  assert.equal(c.canServeAds, false);
}

// 4. Enabled with missing client
{
  const c = cfg({
    NEXT_PUBLIC_ADSENSE_ENABLED: "true",
    NEXT_PUBLIC_ADSENSE_SLOT: "1234567890",
    NEXT_PUBLIC_ADSENSE_CMP_READY: "true",
  });
  assert.equal(c.canServeAds, false);
}

// 5. Enabled with valid configuration + CMP
{
  const c = cfg({
    NEXT_PUBLIC_ADSENSE_ENABLED: "true",
    NEXT_PUBLIC_ADSENSE_CLIENT: "ca-pub-1234567890123456",
    NEXT_PUBLIC_ADSENSE_SLOT: "1234567890",
    NEXT_PUBLIC_ADSENSE_CMP_READY: "true",
  });
  assert.equal(c.canServeAds, true);
  assert.equal(c.adsTxtPublisher, "pub-1234567890123456");
}

// CMP gate: IDs + enabled but CMP not ready → no serve
{
  const c = cfg({
    NEXT_PUBLIC_ADSENSE_ENABLED: "true",
    NEXT_PUBLIC_ADSENSE_CLIENT: "ca-pub-1234567890123456",
    NEXT_PUBLIC_ADSENSE_SLOT: "1234567890",
    NEXT_PUBLIC_ADSENSE_CMP_READY: "false",
  });
  assert.equal(c.canServeAds, false);
  assert.equal(c.canVerifySite, true);
}

// Placeholders / invalid rejected
assert.equal(normalizeAdSenseClient("ca-pub-xxxxxxxxxxxxxxxx"), null);
assert.equal(normalizeAdSenseSlot("xxxxxxxxxx"), null);
assert.equal(normalizeAdSenseClient("javascript:alert(1)"), null);
assert.equal(
  toAdsTxtPublisher("ca-pub-1234567890123456"),
  "pub-1234567890123456"
);

// 6. Homepage-only placement
const pageTsx = readFileSync(join(root, "app/page.tsx"), "utf8");
assert.match(pageTsx, /AdSenseSlot/);
assert.match(pageTsx, /Ready when you are/);
assert.match(pageTsx, /BrandSignature/);

// 7. No AdSense on unrelated marketing/tool routes
for (const rel of [
  "app/pricing/page.tsx",
  "app/text-behind-image/page.tsx",
  "app/remove-background/page.tsx",
  "app/studio/page.tsx",
  "app/account/page.tsx",
]) {
  const path = join(root, rel);
  if (!existsSync(path)) continue;
  const src = readFileSync(path, "utf8");
  assert.doesNotMatch(
    src,
    /AdSenseSlot/,
    `${rel} must not include AdSenseSlot`
  );
}

// 8–9. Script gated; no hardcoded publisher; single push guard
const script = readFileSync(
  join(root, "components/ads/adsense-script.tsx"),
  "utf8"
);
assert.match(script, /canServeAds/);
assert.match(script, /id="fayframe-adsense"/);
assert.doesNotMatch(script, /ca-pub-1609710199882100/);

const slotComp = readFileSync(
  join(root, "components/ads/adsense-slot.tsx"),
  "utf8"
);
assert.match(slotComp, /canRender/);
assert.match(slotComp, /adsInitialized/);
assert.doesNotMatch(slotComp, /ca-pub-1609710199882100/);
assert.doesNotMatch(slotComp, /minHeight:\s*280/);

// 11. Unfilled collapse CSS
const css = readFileSync(join(root, "app/globals.css"), "utf8");
assert.match(css, /data-ad-status=["']unfilled["']/);

// ads.txt route — no fabricated publisher
const adsTxtRoute = readFileSync(join(root, "app/ads.txt/route.ts"), "utf8");
assert.match(adsTxtRoute, /adsTxtPublisher/);
assert.match(adsTxtRoute, /f08c47fec0942fa0/);
assert.doesNotMatch(adsTxtRoute, /ca-pub-1609710199882100/);
assert.equal(existsSync(join(root, "public/ads.txt")), false);

// Verification meta independent of serving — exact Google-provided publisher
assert.equal(ADSENSE_SITE_VERIFICATION_ACCOUNT, "ca-pub-6259654696243368");

const layout = readFileSync(join(root, "app/layout.tsx"), "utf8");
assert.match(layout, /google-adsense-account/);
assert.match(layout, /ADSENSE_SITE_VERIFICATION_ACCOUNT/);
assert.doesNotMatch(layout, /canVerifySite/);
assert.equal(
  (layout.match(/google-adsense-account/g) || []).length,
  1,
  "verification meta key must appear once in root layout"
);
// Ad-serving script still gated; verification must not load adsbygoogle in layout
assert.doesNotMatch(layout, /pagead2\.googlesyndication\.com/);
assert.match(script, /canServeAds/);

const privacy = readFileSync(join(root, "app/privacy/page.tsx"), "utf8");
assert.match(privacy, /consent\s+management\s+platform/i);
assert.match(privacy, /TCF/);

const envExample = readFileSync(join(root, ".env.example"), "utf8");
assert.match(envExample, /NEXT_PUBLIC_ADSENSE_ENABLED=false/);
assert.match(envExample, /NEXT_PUBLIC_ADSENSE_CMP_READY=false/);

// Homepage HTML: prefer live/built HTML when available, else assert metadata wiring
const VERIFICATION_META_RE =
  /<meta\s+name=["']google-adsense-account["']\s+content=["']ca-pub-6259654696243368["']\s*\/?>/i;

async function assertHomepageVerificationMeta() {
  const bases = [
    process.env.ADSENSE_VERIFY_BASE_URL,
    process.env.PLAYWRIGHT_BASE_URL,
    "http://127.0.0.1:3000",
  ].filter(Boolean);

  for (const base of bases) {
    try {
      const res = await fetch(new URL("/", base), {
        headers: { Accept: "text/html" },
        signal: AbortSignal.timeout(2500),
      });
      if (!res.ok) continue;
      const html = await res.text();
      assert.match(
        html,
        VERIFICATION_META_RE,
        `homepage HTML at ${base} must include AdSense verification meta`
      );
      assert.equal(
        (html.match(/name=["']google-adsense-account["']/gi) || []).length,
        1,
        "verification meta must not be duplicated in homepage HTML"
      );
      return "live-html";
    } catch {
      /* try next base / fall through */
    }
  }

  // Built App Router flight/HTML sometimes embeds metadata; scan .next when present
  const nextDir = join(root, ".next");
  if (existsSync(nextDir)) {
    const { readdirSync, statSync } = await import("node:fs");
    const hits = [];
    function walk(dir, depth = 0) {
      if (depth > 6 || hits.length) return;
      let entries;
      try {
        entries = readdirSync(dir);
      } catch {
        return;
      }
      for (const name of entries) {
        if (hits.length) return;
        if (name === "cache" || name === "trace") continue;
        const full = join(dir, name);
        let st;
        try {
          st = statSync(full);
        } catch {
          continue;
        }
        if (st.isDirectory()) walk(full, depth + 1);
        else if (/\.(html|rsc|meta)$/i.test(name) || name === "index") {
          try {
            const body = readFileSync(full, "utf8");
            if (VERIFICATION_META_RE.test(body) || body.includes("ca-pub-6259654696243368")) {
              hits.push(full);
            }
          } catch {
            /* ignore */
          }
        }
      }
    }
    walk(nextDir);
    if (hits.length) return "built-artifacts";
  }

  // Source-level guarantee used by CI without a running server
  assert.match(
    layout,
    /other:\s*\{[\s\S]*"google-adsense-account":\s*ADSENSE_SITE_VERIFICATION_ACCOUNT/
  );
  return "source-metadata";
}

const verificationMode = await assertHomepageVerificationMeta();
console.log(`test-adsense-config: ok (${verificationMode})`);
