# Fayframe Export Reliability Fix Report

**Date:** 2026-12-05  
**Branch:** `fayframe/text-behind-mvp`  
**Evidence:** Production Android Chrome — preview OK, Export → “Could not read the project image…”

---

## Confirmed root cause

Production already skipped `crossOrigin` on blob/data URLs (prior Android fix), but export still re-loaded project photos with `new Image()` against **ephemeral `blob:` URLs**.

On Android Chrome this fails intermittently even while `<img>` preview continues to paint from a cached decode:

1. Upload creates `URL.createObjectURL(file)` for preview + cutout.  
2. Preview uses native `<img src=blob:…>` (works).  
3. Export calls `loadImage(blobUrl)` → `HTMLImageElement` reload of the same blob URL.  
4. `onerror` → **“Could not read the project image. Re-upload the photo and try again.”**  
5. Additional risks: undo history kept revoked blob URLs; IDB autosave stored huge data URLs / stale blob URL strings that break after restore.

**Not** a missing photo in React state (preview proved the composition existed).  
**Not** fixed by telling users to re-upload when the Blob was still in memory.

---

## Fix summary

| Area | Change |
|---|---|
| Image lifecycle | `lib/editor/image-source.ts` — Blob registry + `createManagedObjectUrl` + `loadDrawable` (`createImageBitmap` first) |
| Text Behind compose | `compose.ts` draws via `loadDrawable`; intermediate compose blob is registered |
| Text Behind export | `export.ts` uses `loadDrawable` for scale step; clearer progress phases |
| Remove BG export | `cutout-export.ts` uses `loadDrawable`; workspace registers managed URLs |
| Scene upload | Segment from **File** blob; clear undo stacks before revoking old URLs |
| Persistence | IDB v3 stores **Blobs**; restore creates fresh managed object URLs |
| Mask refine | Data URLs converted to managed Blob URLs before export |

---

## Files changed

- `lib/editor/image-source.ts` (new)
- `lib/editor/compose.ts`
- `lib/editor/export.ts`
- `lib/editor/cutout-export.ts`
- `lib/editor/scene-context.tsx`
- `lib/editor/project-store.ts`
- `lib/editor/segmentation.ts`
- `components/remove-bg/remove-bg-workspace.tsx`
- `components/studio/export-modal.tsx`
- `scripts/test-export-image-load.mjs`
- This report

---

## Formats / behaviour

| Format | TBI | Remove BG |
|---|---|---|
| PNG | Composition + alpha where cutout applies | Alpha retained |
| JPEG | White letterbox fill | Solid background fill |
| WebP | Encoded when browser supports | Same; clear error if unsupported |
| PDF | Pro path unchanged | N/A |

Sizes: Original, Instagram square/portrait/story, custom — unchanged API.

---

## Browser matrix

| Environment | Status |
|---|---|
| Typecheck / unit smoke / production build | Automated in this change |
| Playwright desktop export pixel proof | **NOT RUN** with real download fixture in this pass |
| Real Android Chrome / Samsung Internet | **NOT TESTED** in this agent environment — required on Preview/Production after deploy |

---

## Automated test results

Recorded at commit time in the agent session (see final report).

---

## Remaining limitations

1. Very large phone photos may still hit canvas memory limits — errors are now more specific.  
2. Undo across **replace photo** no longer restores prior image blobs (history cleared on replace to avoid revoked-URL traps).  
3. Real-device export QA remains mandatory before calling production “verified.”  
4. Do not claim the live site is fixed until this commit is deployed.
