# Fayframe UI polish — launch QA report

**Date:** 2026-12-04 (updated after pre-launch browser QA)
**Scope:** Visual defects from launch screenshots + responsive / editor / OAuth / prod-drift verification
**Live gates:** `DODO_LIVE_CHECKOUT_ENABLED=false`, `DODO_SPONSOR_LIVE_ENABLED=false`, `DODO_PAYMENTS_ENVIRONMENT=test_mode` (unchanged)

---

## 1–4. Issues, root causes, files, fixes

| Issue | Root cause | Files changed | Fix |
| --- | --- | --- | --- |
| **1. Hero edge shading** | Body + `.ff-hero` used competing radial gradients; hero was `width: 92%` so side margins showed a different wash than the hero “box” | `app/globals.css` | Full-bleed hero shell; solid `--background`; remove body/hero edge radials; keep glow only on `.ff-hero-visual-glow` |
| **2. Large gap above FAYFRAME wordmark** | Empty AdSense `<ins>` (no slot id) still mounted full-width responsive unit (~300–520px blank ivory); plus forced `brand-signature` min-height | `app/globals.css`, `app/page.tsx`, `components/ads/adsense-slot.tsx`, pricing/tool pages | **AdSense returns null without `NEXT_PUBLIC_ADSENSE_SLOT`**; remove padded empty wrappers; brand-signature `min-height: 0` |
| **3. Mobile sponsor preview overlap** | Absolute `01` over flex row logo | `components/sponsors/sponsor-card.tsx` | Mobile CSS grid: `[slot \| logo \| text]` with reserved columns + `Sponsored` badge |
| **4. Form inputs clipped left** | `.ff-section { overflow: hidden }` clipped borders/focus; inputs lacked consistent `box-sizing` / width | `app/globals.css`, `components/sponsors/advertise-client.tsx` | `overflow: visible` on sections; shared `.ff-form-control` (`width:100%`, `box-sizing:border-box`, in-box focus ring) |
| **5. Descenders clipped (`g`)** | Fixed `h-9`/`h-10` buttons + tight `line-height: 1.02` on hero title | `components/ui/button.tsx`, `components/authenticate.tsx`, `app/account/page.tsx`, `app/globals.css` | `min-h-*` + `leading-normal` on buttons; hero title `line-height: 1.12` |
| **6. Internal pricing/dev copy** | Pricing UI showed `DODO_LIVE_CHECKOUT_ENABLED` | `app/pricing/page.tsx`, `components/site/pricing-teaser.tsx`, `components/account/account-dashboard.tsx`, API routes, `app/api/health/route.ts` | Customer-facing copy; unavailable state when live-gated; sanitize toast/API errors; health exposes `proCheckoutAvailable` only |
| **7. Studio Google CTA overlap** | Fixed guest “Sign in with Google” sat `bottom-right` over inspector presets | `app/studio/page.tsx` | Desktop: bottom-left over canvas; mobile: above bottom tab bar |
| **8. Remove BG editor under site chrome** | Fullscreen editor `fixed z-50` trapped in `.ff-section` stacking context (`z-index: 1`); site header painted over / marketing text visible under canvas | `components/remove-bg/remove-bg-workspace.tsx` | Portal active editor (+ mask editor) to `document.body` at `z-[100]` |

Also removed public `SPONSOR_CONTACT_EMAIL` hint from advertise UI.

---

## 5. Before / after (visual)

| Surface | Before | After (verified locally) |
| --- | --- | --- |
| Homepage hero | Side colour bands vs center ivory | Solid ivory full-bleed; decorative glow local to visual |
| Footer wordmark | Large empty band above FAYFRAME | Ready CTA → brand signature gap **0px** (AdSense collapsed) |
| Advertise mobile preview | `01` over logo | Slot / logo / text columns |
| Advertise form | Left border / focus clipped | Full borders; focus ring via box-shadow; form left clip **false** at 320–430 |
| Pricing cards | Env-var footnote | Clean subscription copy; no env names (local) |
| Sign-in / buttons | Fixed-height clip risk | min-height + normal leading; `g` visible |
| Studio guest CTA | Overlaps style grid (desktop) | Bottom-left of canvas |
| Remove BG active editor | Site header + FAQ under canvas | Fullscreen portal shell over body |

Screenshot artifacts: `docs/launch-qa/screenshots/ui-polish-matrix/`

---

## 6. Responsive viewport screenshot matrix

**Tool:** `scripts/ui-polish-screenshot-qa.mjs` (Playwright Chromium)
**Base:** `http://127.0.0.1:3010`
**Widths:** 320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920
**Pages:** home, pricing, account (sign-in), advertise, studio, remove-bg, text-behind-seo
**Checks:** horizontal overflow, env-var leak, AdSense blank, Ready→brand gap, clipped text candidates, form left-clip (advertise mobile), top (+ footer on home) PNGs

| Result | Count |
| --- | ---: |
| PASS | **70** |
| FAIL | **0** |
| TOTAL | **70** |

| Width | Home | Pricing | Account | Advertise | Studio | Remove BG | Text-behind SEO |
| ---: | --- | --- | --- | --- | --- | --- | --- |
| 320–430 | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 768 | PASS | PASS | PASS | PASS | PASS | PASS | PASS |
| 1024–1920 | PASS | PASS | PASS | PASS | PASS | PASS | PASS |

Home footer gap Ready→brand: **0** at every width. Advertise form `clippedLeft: false` at 320–430.

Raw JSON: `docs/launch-qa/screenshots/ui-polish-matrix/matrix-results.json`

---

## 7. Editor chrome QA

**Tool:** `scripts/ui-editor-chrome-qa.mjs`
Artifacts: `docs/launch-qa/screenshots/ui-polish-matrix/editor/`

| Surface | Empty state | After sample | Notes |
| --- | --- | --- | --- |
| Studio mobile (390) | PASS — upload, sample, Style/Text/Image/Layers/More, Export | Sample click did not always commit on mobile timing | Upload + chrome present; no overflow |
| Studio desktop (1440) | PASS — split canvas + inspector | PASS — Processing → editor controls | Google CTA moved off inspector |
| Remove BG mobile | PASS — dropzone + sample | PASS — Download / Refine / Export tabs | Portal shell after load |
| Remove BG desktop | PASS — dropzone + sample | PASS — checkerboard preview + sidebar Download | No dual-nav / FAQ bleed after portal fix |

**Functional note:** Segmentation algorithms unchanged. Sample Portrait exercised upload → process → preview chrome only.

---

## 8. Google OAuth verification

**Tool:** `scripts/ui-oauth-structure-qa.mjs`
Artifacts: `docs/launch-qa/screenshots/ui-polish-matrix/oauth/`

| Check | Result |
| --- | --- |
| Sign in with Google button on `/account` | **PASS** |
| Click starts OAuth redirect | **PASS** → `accounts.google.com` |
| Complete Google account selection | **NOT TESTED** (no dedicated test account / credentials) |
| Redirect back + session cookie | **NOT TESTED** |
| Account profile load | **NOT TESTED** |
| Logout | **NOT TESTED** |
| Session persistence | **NOT TESTED** |

OAuth implementation (`components/authenticate.tsx` → Supabase `signInWithOAuth`) was not modified.

---

## 9. Production / Preview deployment comparison

| Target | Result |
| --- | --- |
| Vercel Preview deploy | **BLOCKED** — `vercel` CLI not authenticated in this environment; no Preview URL available |
| Public production `https://fayframe.com` vs local | **COMPARED** via `scripts/ui-prod-vs-local-qa.mjs` |

Production drift (expected until redeploy):

| Route | Drift |
| --- | --- |
| `/` | Prod still reserves AdSense blank (~280px); footer gap prod **369** vs local **0** |
| `/pricing` | Prod AdSense blank; **prod still shows `DODO_LIVE_*` copy** |
| `/advertise`, `/studio`, `/account` | No measured AdSense/env drift in this pass |

Artifacts: `docs/launch-qa/screenshots/ui-polish-matrix/prod-vs-local/`

**Action required for launch:** deploy current branch to Preview/Production so CDN CSS/JS match local polish. Do not claim production pixel-parity until that deploy.

---

## 10. Accessibility (this pass)

- Form focus rings not clipped (advertise inputs).
- Buttons retain `min-h-*` / `leading-normal` (descenders).
- Remove BG editor uses `role="dialog"` + `aria-modal` on portaled shell.
- Reduced-motion header rules untouched.
- Real screen-reader walkthrough: **NOT TESTED**.

---

## 11. Automated results (prior polish pass; gates re-confirmed)

| Command | Result |
| --- | --- |
| `npm run typecheck` | **PASS** (prior) |
| `npm run lint` | **PASS** (prior; existing warnings only) |
| `npm test` | **PASS** (prior) |
| `npm run build` | **PASS** (prior) |
| Playwright screenshot matrix | **PASS** 70/70 |
| Editor chrome QA | **PASS** (after portal + CTA fixes) |
| OAuth structure | **STRUCTURE_PASS** |
| Live gate env audit | **PASS** — all false / `test_mode` |

---

## 12. Remaining / blockers

| Item | Status |
| --- | --- |
| Deploy Preview with polish CSS (AdSense collapse, pricing copy, portal editor) | **BLOCKED** — needs authenticated deploy |
| Pixel-perfect local ↔ production after deploy | **NOT TESTED** (prod still stale) |
| Real Google OAuth end-to-end (login/logout/session) | **NOT TESTED** — no test account |
| Real Dodo payments / live checkout | **NOT TESTED** — gates remain off (correct) |
| Studio mobile sample auto-load timing flake | Residual; upload path still available |
| Full a11y audit (axe / SR) | **NOT TESTED** |

---

## Final verdict

| Gate | Verdict |
| --- | --- |
| **UI VERIFIED** | **YES** — local responsive screenshot matrix 70/70; editors inspected; two defects found and fixed in this pass |
| **PREVIEW VERIFIED** | **NO** — Preview deploy unavailable (auth blocked); production still stale vs local |
| **AUTHENTICATION VERIFIED** | **PARTIAL** — OAuth redirect structure PASS; full Google sign-in / session **NOT TESTED** |
| **PAYMENT SANDBOX VERIFIED** | **YES** — gates remain `false` / `test_mode`; no live charges; no product/webhook changes |
| **LIVE LAUNCH READY** | **NO** — blocked on (1) deploying polish to Preview/Production, (2) optional real OAuth smoke with a test account |

**Summary counts:** PASS (matrix + editor + gates) · FAIL 0 · BLOCKED 1 (Preview) · NOT TESTED (full OAuth, post-deploy pixel parity, live payments)

Redeploy when ready, then re-run `node scripts/ui-prod-vs-local-qa.mjs` against the Preview URL.
