/**
 * Free download quota contracts (3 successful exports; editing ungated).
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const downloadQuota = readFileSync(
  join(root, "lib/billing/download-quota.ts"),
  "utf8"
);
const features = readFileSync(join(root, "lib/billing/features.ts"), "utf8");
const migration = readFileSync(
  join(root, "supabase/migrations/20261205_02_export_download_quota.sql"),
  "utf8"
);
const consumeRoute = readFileSync(
  join(root, "app/api/exports/consume/route.ts"),
  "utf8"
);
const quotaRoute = readFileSync(
  join(root, "app/api/exports/quota/route.ts"),
  "utf8"
);
const studio = readFileSync(join(root, "app/studio/page.tsx"), "utf8");
const exportModal = readFileSync(
  join(root, "components/studio/export-modal.tsx"),
  "utf8"
);
const textCustomizer = readFileSync(
  join(root, "components/editor/text-customizer.tsx"),
  "utf8"
);
const fontPicker = readFileSync(
  join(root, "components/editor/font-picker.tsx"),
  "utf8"
);
const removeBg = readFileSync(
  join(root, "components/remove-bg/remove-bg-workspace.tsx"),
  "utf8"
);

assert.match(downloadQuota, /FREE_DOWNLOAD_LIMIT\s*=\s*3/);
assert.match(downloadQuota, /free download\$\{n === 1 \? "" : "s"\} remaining/);
assert.match(downloadQuota, /Your free downloads are used up/);

assert.match(migration, /consume_export_download/);
assert.match(migration, /get_export_download_quota/);
assert.match(migration, /merge_export_download_usage/);
assert.match(migration, /idempotency_key/);
assert.match(migration, /p_limit integer DEFAULT 3/);

assert.match(consumeRoute, /idempotencyKey/);
assert.match(quotaRoute, /resolveQuotaSubject/);

assert.match(studio, /useDownloadQuota/);
assert.match(studio, /openExport/);
assert.match(studio, /DownloadUpsellModal/);
assert.doesNotMatch(studio, /canRunFreeGeneration/);
assert.doesNotMatch(studio, /consumeGenerationIfNeeded/);
assert.match(studio, /formatFreeDownloadsLeft/);

assert.match(exportModal, /consumeDownload/);
assert.match(exportModal, /Confirming download allowance/);
assert.doesNotMatch(exportModal, /PDF export requires Pro/);
assert.doesNotMatch(exportModal, /maxFreeExportEdge/);

assert.doesNotMatch(textCustomizer, /isPaidUser/);
assert.doesNotMatch(textCustomizer, /premiumFeature/);
assert.doesNotMatch(fontPicker, /requestProUpgrade/);
assert.doesNotMatch(fontPicker, /Premium Fonts \(Upgrade/);

assert.match(removeBg, /consumeDownload/);
assert.match(removeBg, /formatFreeDownloadsLeft/);
assert.match(removeBg, /DownloadUpsellModal/);

assert.match(features, /premium_fonts/);
assert.match(features, /return true/);

// Format helper behaviour (inline mirror)
function formatFreeDownloadsLeft(state, options) {
  if (options?.loading) return "Checking free downloads…";
  if (options?.error) return "Couldn’t load download allowance — retry shortly";
  if (!state) return "Checking free downloads…";
  if (state.isPro) return "Pro · unlimited downloads";
  if (state.exhausted || state.downloadsRemaining <= 0) {
    return "Your free downloads are used up";
  }
  const n = state.downloadsRemaining;
  return `${n} free download${n === 1 ? "" : "s"} remaining`;
}

assert.equal(
  formatFreeDownloadsLeft({ isPro: false, downloadsRemaining: 3, exhausted: false }),
  "3 free downloads remaining"
);
assert.equal(
  formatFreeDownloadsLeft({ isPro: false, downloadsRemaining: 1, exhausted: false }),
  "1 free download remaining"
);
assert.equal(
  formatFreeDownloadsLeft({ isPro: false, downloadsRemaining: 0, exhausted: true }),
  "Your free downloads are used up"
);
assert.equal(
  formatFreeDownloadsLeft({ isPro: true, downloadsRemaining: 0, exhausted: false }),
  "Pro · unlimited downloads"
);

console.log("test-download-quota: ok");
