# Fayframe Studio — Free Upload, Mobile Picker & Quota Fix

**Date:** 2026-12-05  
**Branch:** `fayframe/text-behind-mvp`  
**Surface:** https://fayframe.com/studio  
**Live gates:** unchanged (`DODO_*_LIVE_ENABLED` not enabled)

---

## Verdict

| Issue | Root cause | Fix |
|-------|------------|-----|
| Upload opens Pro modal | `handleUpload` gated the **file picker** on `images_generated < 2`. Raw profile rows often had `images_generated === undefined`, and `undefined < 2` is **false**, so Free users were paywalled before picking a photo. | Upload/replace always opens gallery (or mobile sheet). Quota is checked only when starting subject separation. |
| NaN free generations | Same raw cast: `2 - undefined` → **NaN** rendered in the UI. | `normalizeProfile` + `safeImagesGenerated` / `formatFreeGenerationsLeft` — never renders NaN. |
| Mobile opens camera only | Single `<input capture="environment">` forced camera. | Separate gallery (no capture) and camera (`capture="environment"`) inputs + mobile sheet. |

---

## Upload flow (after fix)

1. **Upload photo / Replace photo** → never opens PayDialog.
2. **Desktop** → hidden gallery `<input accept="image/*" …>` (no `capture`).
3. **Mobile / coarse pointer** → `PhotoSourceSheet`: Choose from gallery | Take a photo | Cancel.
4. File chosen → validate (JPG/PNG/WebP, ≤25 MB) → if Free allowance exhausted → PayDialog; else `processFile` (subject separation).
5. Successful separation → increment `images_generated` (local + Supabase for signed-in users).
6. Opening editor, switching fonts, editing text, preview, or opening the plan modal does **not** consume quota.

---

## Files changed

- `app/studio/page.tsx` — upload vs generation split, dual inputs, normalized profile load, quota UI
- `lib/billing/free-quota.ts` — safe counters / remaining / display
- `components/studio/photo-source-sheet.tsx` — mobile gallery vs camera sheet
- `scripts/test-studio-free-upload.mjs` — unit assertions
- `e2e/studio-free-upload.spec.ts` — Playwright coverage
- `package.json` — wire unit script into `npm test`
- `docs/launch-qa/FAYFRAME_STUDIO_FREE_UPLOAD_FIX.md` — this report

---

## Tests

### Unit (`npm test` includes `test-studio-free-upload`)

- Undefined/null/`NaN` usage → remaining **2**, no NaN string
- 0/1 remaining → can generate; 2 → blocked for Free; Pro always allowed
- Studio source: gallery input without `capture`; camera input with `capture="environment"`
- Studio source: no legacy upload paywall pattern; uses `normalizeProfile` + `canRunFreeGeneration`

### Playwright (`e2e/studio-free-upload.spec.ts`)

Against local production server (`127.0.0.1:3020`):

| # | Test | Result |
|---|------|--------|
| 1 | Chromium: Upload opens file chooser; no plan modal | PASS |
| 2 | Chromium: quota label never NaN | PASS |
| 3 | Chromium: mobile sheet (skipped) | SKIP |
| 4 | Mobile: Upload → sheet → gallery chooser; no plan modal | PASS |
| 5 | Mobile: quota label never NaN | PASS |
| 6 | Mobile: gallery + camera + cancel | PASS |

**Totals:** 5 passed, 1 skipped, 0 failed

### Commands run

| Command | Result |
|---------|--------|
| `tsc --noEmit` | PASS |
| `next lint` | PASS (existing unrelated warnings only) |
| `npm test` | PASS (includes studio free-upload) |
| `next build` | PASS |
| Playwright studio-free-upload | PASS (5/5 + 1 skip) |

---

## Regression protection

- Pro-only presets / PDF / HD export gates unchanged
- Explicit **Get Pro** still opens PayDialog
- Exhausted Free allowance still opens PayDialog on composition attempt (not on picker open)
- Failed profile fetch: fail-closed on generation (treat as exhausted), upload still allowed, error copy shown
- Dodo Live gates not modified

---

## Before / after

**Before (production screenshot):** Upload → Choose your plan; footer `NaN free generations left`.

**After:** Upload → system picker / mobile sheet; quota label like `2 free generations left` (or loading/error copy); plan modal only for Get Pro, Pro features, or exhausted generation attempts.

---

## Git

Commit message target: `fix: restore free studio uploads and mobile photo selection`  
Push target: `origin/fayframe/text-behind-mvp` (no force-push, no Production promote).
