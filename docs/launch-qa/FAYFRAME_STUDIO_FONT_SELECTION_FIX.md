# Fayframe — Studio font selection fix

**Date:** 5 December 2026  
**Branch:** `fayframe/text-behind-mvp`  
**Live payment gates:** unchanged (`DODO_LIVE_CHECKOUT_ENABLED=false`, `DODO_SPONSOR_LIVE_ENABLED=false`)

## 1. Exact root cause

Two compounding issues:

1. **Google Fonts never loaded in the Fayframe App Router layout.** The legacy app imported `@/app/fonts.css`; the new `app/layout.tsx` dropped that import. Production studio only had Syne/Figtree (site chrome). Selecting “Playfair Display” updated React state / the dropdown label, but the browser had no Playfair face → system fallback (often Times/Georgia). Different catalogue names therefore looked identical or nearly identical.

2. **Studio COEP was `require-corp`.** Even after restoring font CSS/network loads, Google Fonts CSS/files lack CORP headers and would be blocked while keeping SharedArrayBuffer isolation. Studio/remove-bg COEP was switched to **`credentialless`**, which keeps `crossOriginIsolated` for `@imgly` WASM while allowing Google Fonts.

Secondary hardening: canvas `ctx.font` now **quotes multi-word families** (`700 72px "Playfair Display"`) via `buildCanvasFont`, and export/compose **await `ensureFontsLoaded`** before painting.

Verified on local production build under `COEP: credentialless`: all six free fonts register as loaded faces; Inter vs Playfair canvas measure widths differ.

## 2. Files changed

| File | Change |
| --- | --- |
| `lib/editor/font-loader.ts` | On-demand Google Fonts loader, quoting, generation guard, Pro upgrade event |
| `lib/editor/compose.ts` | Quoted canvas fonts + pre-paint font ensure |
| `lib/editor/export.ts` | Ensure fonts before compose |
| `lib/editor/scene-graph/render.ts` | Quoted canvas fonts |
| `lib/editor/scene-context.tsx` | Skip no-op text attribute updates (cleaner undo) |
| `components/editor/font-picker.tsx` | Load-on-select, Pro lock → upgrade, loading/error UI |
| `components/studio/canvas-preview.tsx` | Quoted `font-family`, remount after font ready |
| `app/studio/page.tsx` | Warm free fonts; listen for Pro upgrade event |
| `next.config.mjs` | COEP `credentialless` for studio / remove-bg / app |
| `scripts/test-studio-fonts.mjs` | Unit checks |
| `e2e/studio-font-selection.spec.ts` | Free font load + premium lock regression |
| `package.json` | Wire font unit script into `npm test` |

Sponsor showcase WIP was **not** staged.

## 3. Font loading implementation

- Dynamic `<link rel="stylesheet">` to Google Fonts CSS2 per family (not the 250-import mega `fonts.css` on every page).
- `document.fonts.load(buildCanvasFont(weight, size, family))`.
- Inflight de-dupe + selection generation so stale loads cannot win races.
- Free fonts warmed on studio mount.

## 4. Canvas redraw / preview

- DOM preview uses `fontFamily: "\"Playfair Display\", sans-serif"` style stacks and remounts on `ff-font-ready` / family change (`fontEpoch`).
- `composeScene` / export wait for faces before glyph paint so downloads match the selected typeface.

## 5. Preview and export comparison

| Check | Result |
| --- | --- |
| Free fonts register under COEP credentialless | Pass (browser evaluate) |
| Canvas measure widths differ (Inter vs Playfair) | Pass |
| Export path calls `ensureFontsLoaded` | Pass (code + unit) |
| Live Production re-verify after Preview deploy | Pending Vercel Preview |

## 6. Free font verification

Inter, Playfair Display, Dancing Script, Oswald, Merriweather, Pacifico — Playwright picker test: each sets `data-current-font`, loads a matching `document.fonts` face, and produces divergent canvas metrics. **Pass.**

## 7. Pro font restrictions

Locked premium items call `requestProUpgrade()` → studio opens existing PayDialog. Free users cannot apply ABeeZee (e2e). Pricing/billing untouched.

## 8. Undo/redo

Font changes go through `updateTextSet` → `pushHistory` once per distinct value. No-op same-font updates skipped. Other attributes unchanged.

## 9. Browser evidence

- Local production server (`next start`) + Playwright chromium: font picker suite passed.
- Credentialless COEP confirmed via response headers; `crossOriginIsolated === true`.
- Network-level Google Fonts load confirmed for all six free families.

## 10. Test results

| Suite | Result |
| --- | --- |
| `tsc --noEmit` | Pass |
| `next lint` | Pass (existing warnings only) |
| `npm test` (incl. `test-studio-fonts`) | Pass |
| `next build` | Pass |
| Playwright `e2e/studio-font-selection.spec.ts` | Pass |

## 11–13. Commit / push / Preview

- **Commit:** `c290c29` — `fix: apply selected fonts to studio canvas and exports`
- **Push:** `origin/fayframe/text-behind-mvp` (non-force)
- **Preview:** Vercel Preview from branch push — confirm fonts in Preview Studio before Production promote.
