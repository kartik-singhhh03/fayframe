# Fayframe — Critical Mobile Upload / Export / Auth Fix

**Date:** 2026-03-05  
**Status:** Implemented locally — **not committed / not claimed production-fixed until redeploy + device QA**

---

## 1. Blank mobile preview — root cause

**Cause:** Mobile `CanvasPreview` used `fillHeight` with CSS that set `.ff-canvas-wrap--fill { height: 100%; min-height: 0 }` inside a scrollable flex child. Preview images use `position: absolute` / `fill`, so they contribute **no intrinsic height**. The flex/content height collapsed to ~0 → empty white region while state still had a loaded image (export button could remain enabled).

Desktop was unaffected because it used `aspect-square` (intrinsic height).

**Fix:**
- Always reserve `aspect-square` + `min-h-[220px]` for the preview stage.
- Stop zeroing `min-height` on `.ff-canvas-wrap--fill`.
- Prefer native `<img>` for `blob:` / `data:` URLs (Android Chrome reliability).
- Keep detecting overlay on top of the visible photo.

---

## 2. Export failure — root cause

**Primary cause:** `loadImage()` always set `img.crossOrigin = "anonymous"` then `img.onerror = reject`. On Android Chrome, `crossOrigin` on **blob:/data:** URLs often fails load. The reject payload was a DOM `Event` (not `Error`), so the modal showed the generic **"Export failed"**.

**Secondary risks:**
- Passing stale `canvasRef.current` as a prop (now `getCanvas()` at click time).
- Huge `toDataURL` strings on mobile memory (now prefer `canvas.toBlob` → object URL).

**Fix:**
- Skip `crossOrigin` for blob/data/relative sources; throw actionable `Error` messages.
- Blob-based compose + export encoding with WebP unsupported messaging.
- Export modal reads live canvas via `getCanvas()`.

---

## 3. Mobile gallery / camera

**Cause (Remove BG):** Single `<input capture="environment">` forced the camera on Android.

**Fix:** Shared `PhotoSourceSheet` (already on Studio) wired into Remove BG with separate gallery (no capture) and camera (`capture="environment"`) inputs. “Choose image” / “New image” open the sheet on coarse/narrow viewports.

---

## 4. Session restoration architecture

- IndexedDB `saveActiveProject` now autosaves whenever `selectedImage` exists (not only after mask).
- `checkpointBeforeAuth()` persists scene + draft meta before Google OAuth.
- Sign-in uses `SignInResumeSheet` overlay — **does not unmount** the editor (previous flow replaced the whole studio with `<Authenticate />`).
- OAuth return: `/studio?restored=1`; `loadActiveProject` hydrates images from IndexedDB.
- Draft meta TTL 24h; no tokens/secrets stored in drafts.

---

## 5. Google OAuth return flow

1. Guest taps Sign in → checkpoint IDB + meta → overlay with `Authenticate redirectTo="/studio?restored=1"`.
2. Supabase Google OAuth navigates away.
3. Return to `/studio` → `loadActiveProject` restores photo/text/cutout.
4. Guest may cancel overlay without losing in-memory state.

---

## 6. Operation lifecycle / races

- Existing Remove BG / Studio segmentation `opId` + abort retained.
- Export refuses empty canvas / missing background with clear errors.
- Intermediate compose blob URLs revoked after export.

---

## 7. Performance changes

- Blob exports instead of giant base64 where possible.
- Earlier autosave uses data URLs in IDB (same as before, triggered sooner).
- Preview no longer fights flex height collapse / extra absolute sizing.

---

## 8. Tests and results

| Check | Result |
|---|---|
| `tsc --noEmit` | PASS |
| `test-mask-refinement` | 38/38 PASS |
| `test-segmentation-progress` | PASS |
| `test-analytics-consent` | PASS |
| `test-export-image-load` | PASS |
| `e2e/studio-mobile-preview.spec.ts` | **5/5 PASS** (320–412 + gallery sheet) |
| `npx next build` | **PASS** |
| Real Android Chrome | **NOT TESTED** in this environment |
| Production fayframe.com | **NOT FIXED until deploy** |

---

## 9. Real device verification status

| Flow | Status |
|---|---|
| Blank preview after upload (mobile shell) | FIXED in code — needs device confirm |
| Export Instagram square PNG | FIXED in code — needs device confirm |
| Remove BG Gallery vs Camera | FIXED in code — needs device confirm |
| Guest sign-in restore | FIXED in code — needs OAuth device confirm |

---

## 10. Remaining blockers

1. Must **deploy** `fayframe/text-behind-mvp` before Production reflects fixes.
2. Confirm Supabase redirect allow-list includes `/studio` (existing pattern).
3. Real mid-range Android Chrome QA for export of large phone photos.
4. HEIC still unsupported (intentional) — show clear message if offered by OS.

---

## PASS / FAIL / BLOCKED / NOT TESTED

| Item | Status |
|---|---|
| Blank preview root cause identified | **PASS** |
| Blank preview code fix | **PASS** |
| Export root cause identified | **PASS** |
| Export code fix | **PASS** |
| Gallery/camera chooser (Remove BG) | **PASS** |
| Auth overlay + IDB checkpoint | **PASS** |
| Unit/typecheck | **PASS** |
| Playwright mobile preview | Run locally |
| Real Android Chrome | **NOT TESTED** |
| Production verified | **BLOCKED** (needs deploy + QA) |
