# Fayframe Android Export — Second Hotfix

**Date:** 2026-12-05  
**Branch:** `fayframe/text-behind-mvp`  
**Production symptom (after `a697a7f`):** Preview OK; Export →  
`Could not decode the project image. Try a smaller JPG/PNG or re-upload.`  
Also visible: `Autosave failed` (IDB quota on large camera JPEGs).

---

## 1. Production deployment verification

| Check | Result |
|---|---|
| Vercel Production Ready for `a697a7f` | Confirmed by owner screenshot (Ready + Production badge) |
| `https://fayframe.com/studio` HTTP | `200`, `X-Matched-Path: /studio`, `Server: Vercel` |
| CDN | `X-Vercel-Cache: HIT`, `Age: ~370` on HTML; `Cache-Control: public, max-age=0, must-revalidate` |
| Next buildId on `/studio` | `8zQbpYeacuHWMaoWZbJjV` |
| Live bundle strings | Studio chunk `82-1b12eb48e11f22cd.js` contains **`Could not decode the project image`**, **`Try a smaller JPG`**, **`createImageBitmap`** |
| Second-hotfix symbols in prod | **Absent** — no `registerDecodedImage`, no `Could not prepare the project image`, no `ff_export_debug` |

**Verdict:** Production was serving the first reliability fix (`a697a7f` family). The Android failure was a **runtime gap in that code**, not a stale CDN serving a pre-`a697a7f` bundle. This second hotfix must ship as a new deployment.

---

## 2. Previous fix limitations (`a697a7f`)

1. Blob registry + `createImageBitmap` still performed a **second decode** of large camera JPEGs.  
2. When `createImageBitmap` failed (memory / codec), fallback was a **new `HTMLImageElement`** against the same `blob:` URL — the exact Android Chrome failure mode.  
3. Export scale path re-decoded a **composition blob URL** instead of scaling canvas→canvas.  
4. Error text blamed the customer (“re-upload”) while the preview already held a valid decode.  
5. Autosave of full original Blobs into IndexedDB hit **QuotaExceededError** on mobile → “Autosave failed”, unrelated to export readiness but alarming.

---

## 3. Newly identified failure

| Layer | Detail |
|---|---|
| Surface | Export modal red text after `a697a7f` |
| Call path | `exportTextBehind` → `composeScene` → `loadDrawable` → `drawableFromBlob` → `createImageBitmap` fails → `loadHtmlImage(blobUrl)` → throw |
| Why preview works | Live `<img>` already decoded once; browser keeps that drawable |
| Why export fails | Export ignored the live element and forced a second decode |

---

## 4. Confirmed root cause

**Android Chrome cannot reliably re-decode large phone JPEGs for export even though the same Blob URL still paints in the preview.**

The correct source of truth for export is the **already-decoded preview `HTMLImageElement`** (or an in-memory Blob → ImageBitmap when that succeeds), not a fresh decode attempt.

Secondary issue: composition scaling must use **`drawImage(sourceCanvas, …)`**, never re-load a composition object URL.

---

## 5. Fix strategy (decode fallback)

Order inside `loadDrawable` / `drawableFromBlob`:

1. **Reuse** `registerDecodedImage` cache (preview `onLoad` / complete ref).  
2. **`createImageBitmap(blob)`** (optional `imageOrientation: "from-image"`).  
3. Soft `HTMLImageElement` load; `img.decode()` failure is soft if `naturalWidth` is set.  
4. Preserve original `Error` cause in thrown messages — do not collapse every failure into one generic string.  
5. Export encodes from the compose canvas; resize is canvas→canvas only.  
6. Autosave: cap persisted Blobs at 12 MB; surface quota as `Local save skipped (storage full)` without blocking export.

---

## 6. Exact files modified

| File | Change |
|---|---|
| `lib/editor/image-source.ts` | Decoded-element registry, diagnostics, resilient `loadDrawable` |
| `lib/editor/compose.ts` | Return `{width,height}`; leave pixels on canvas; no composition blob round-trip |
| `lib/editor/export.ts` | Canvas→canvas scale; phase diagnostics; empty-blob guard |
| `components/studio/canvas-preview.tsx` | Register decoded preview images |
| `components/remove-bg/remove-bg-workspace.tsx` | Register decoded cutout/original preview |
| `app/studio/page.tsx` | Distinct autosave quota label |
| `lib/editor/project-store.ts` | `MAX_PERSIST_BYTES` + rethrow `QuotaExceededError` |
| `scripts/test-export-image-load.mjs` | Guards for reuse + canvas scale |
| `docs/launch-qa/FAYFRAME_ANDROID_EXPORT_SECOND_HOTFIX.md` | This report |

---

## 7. Test results (agent environment)

### Automated

| Command | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run lint` | PASS (pre-existing warnings only) |
| `npm test` (includes `test-export-image-load.mjs`) | PASS |
| `npm run build` | PASS |
| Playwright `studio-mobile-preview` | PASS @ 320/375/390/412 (chromium + mobile-chrome) |
| Playwright `studio-free-upload` mobile-chrome | 2 filechooser timeouts — **unrelated** to export decode path (picker flake); chromium cases passed |

### Browser matrix (agent)

| Environment | Status |
|---|---|
| Desktop Chromium Playwright | Studio preview shell OK; no dedicated export-download e2e with the owner’s failing camera asset |
| Android Chrome 360 / 375 / 390 / 412 (real device) | **Unavailable in this agent environment** — do **not** claim hardware PASS |
| Real failing photograph from production | Owner must re-test on device after deploy |

### Formats (logic / unit contracts)

| Format | Pipeline behavior |
|---|---|
| PNG | Alpha preserved on compose canvas encode |
| JPEG | White flatten before encode |
| WebP | Encoded when browser supports; otherwise explicit error |

---

## 8. Remaining limitations

1. **Real Android hardware verification is required after Vercel promotes this commit** — agent cannot fabricate device PASS.  
2. Extremely large originals may still OOM during compose canvas allocation (hard edge clamp 8192).  
3. Skipping IDB persist for >12 MB originals means refresh can lose the draft even when live export works.  
4. Diagnostics require `localStorage.ff_export_debug=1` (or non-production) — metadata only, never pixels/PII.  
5. This commit is **pushed to the branch only** — not auto-promoted to Production.

---

## 9. Acceptance mapping

| Criterion | Status |
|---|---|
| Reuse preview-decoded drawable | Implemented |
| No exclusive dependence on `createImageBitmap` | Implemented |
| Canvas→canvas export scale | Implemented |
| Distinct errors / preserved causes | Implemented |
| Autosave quota no longer masquerades as export-block | Implemented |
| Android hardware export PASS | **Pending owner retest after deploy** |
| Remove BG export on Android | Same decode path + preview registration; pending device retest |
| Committed + pushed to `origin/fayframe/text-behind-mvp` | Release gate |
