# Fayframe — Premium animated sponsor showcase

**Date:** 5 December 2026  
**Branch:** `fayframe/text-behind-mvp`  
**Payment gates:** unchanged (`DODO_LIVE_CHECKOUT_ENABLED=false`, `DODO_SPONSOR_LIVE_ENABLED=false`)

## 1. Files changed

| Area | Files |
| --- | --- |
| Showcase UI | `components/sponsors/sponsor-showcase.tsx`, `sponsor-card.tsx`, `sponsor-grid.tsx`, `sponsor-grid-client.tsx`, `seasonal-decor.tsx` |
| Inventory helper | `lib/sponsors/showcase-inventory.ts` |
| Seasonal system | `lib/sponsors/seasonal-theme.ts`, `seasonal-service.ts`, `app/api/admin/seasonal/route.ts`, `app/admin/seasonal/page.tsx`, `components/admin/admin-seasonal-client.tsx`, `components/admin/admin-nav.tsx` |
| Styles | `app/globals.css` (premium atmosphere, outlines, float, seasonal) |
| Migration | `supabase/migrations/20261205_01_sponsor_seasonal_theme.sql` |
| Tests | `scripts/test-sponsor-showcase.mjs`, `e2e/sponsor-showcase.spec.ts` |
| Screenshots | `docs/launch-qa/screenshots/sponsor-showcase-{375,768,1280,1440}.png` |

Unrelated WIP (font docs / other audits) was **not** staged.

## 2. Animations implemented

- Ambient emerald/champagne orbs + sparkles + occasional section light sweep (CSS).
- Floating three-card composition with staggered float durations; hover pauses float.
- Paid cards: rotating emerald/champagne conic outline + hover sheen/elevation.
- House cards: forest/sage outline + featured badge + glow on hover.
- Empty slots: dashed invitation outline; plus glow on hover; sheen.
- Entry rise reveals with stagger; tab-hidden pauses animations.

## 3. Seasonal themes

Presets: none, christmas, new_year, valentine, spring, summer, autumn, diwali, eid, halloween.  
Default: **none / disabled**. Activation only when admin enables + date window passes server-side validation. Desktop/mobile visibility toggles. Immediate disable control in admin.

## 4. Admin configuration

- Nav: **Seasonal Decor** → `/admin/seasonal`
- API: `GET/POST /api/admin/seasonal` (SPONSOR_ADMIN_EMAILS)
- Storage: `app_settings.sponsor_seasonal_theme` JSON

## 5. Paid / house isolation

- `mergeHouseIntoSlots` unchanged — never displaces paid creatives.
- Paid badge: Sponsored; house: Featured by Fayframe.
- SnapText remains eligible for preferred slot 03 when published.

## 6. Slot inventory

`countAvailableShowcaseSlots` counts only `status === "available"` without paid or house occupancy. CTA inventory copy uses that count. Intro `$3.99` / ₹199 label shown only when `DODO_SPONSOR_LAUNCH_DISCOUNT_CODE` is configured.

## 7. Responsive screenshots

Captured locally against production build:

- `docs/launch-qa/screenshots/sponsor-showcase-375.png`
- `docs/launch-qa/screenshots/sponsor-showcase-768.png`
- `docs/launch-qa/screenshots/sponsor-showcase-1280.png`
- `docs/launch-qa/screenshots/sponsor-showcase-1440.png`

## 8. Accessibility

- `prefers-reduced-motion` disables floats/outlines/particles.
- Focus-visible rings retained on CTAs and cards.
- Decorative layers `aria-hidden`.
- Visibility pause when document hidden.

## 9. Performance

- CSS-only transforms/opacity; no JS animation loops.
- ≤8 seasonal particles.
- Lazy logo images unchanged.

## 10. Test results

| Check | Result |
| --- | --- |
| Typecheck | Pass |
| Lint | Pass (existing warnings) |
| `npm test` (incl. showcase) | Pass |
| `next build` | Pass |
| Playwright sponsor showcase | Pass (5) |

## 11–13. Git / Preview

- **Commit:** `2be1be3` — `feat: launch premium animated sponsor showcase`
- **Branch push:** `origin/fayframe/text-behind-mvp` (non-force)
- **Preview:** Vercel Preview from branch — verify homepage `#sponsors` before Production promote.

## 14. Production promotion

1. Open the Vercel Preview URL for this commit.
2. Confirm SnapText in slot 03, empty slots, CTAs → `/advertise`, reduced-motion, mobile/desktop.
3. Promote that specific Preview deployment (or merge/redeploy Production) only after visual QA.
4. Do **not** enable Live Dodo checkout as part of this release.
5. Optional: run seasonal migration / upsert `sponsor_seasonal_theme` in Production `app_settings` (defaults remain off).
