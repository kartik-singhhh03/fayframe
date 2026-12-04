# Fayframe — Final MVP Report (two-product launch)

**Branch:** `fayframe/text-behind-mvp`  
**Customer-facing tools:** Text Behind Image + Remove Background  
**Payments:** Dodo only (Stripe routes/deps removed)

## 1. Implemented

| Area | Detail |
|------|--------|
| Text Behind | Existing editor preserved (viewport, layers, presets, export modal, autosave, IMG.LY via shared `segmentSubject`) |
| Remove Background | `/remove-background` — upload, studio shell, checkerboard, before/after, zoom, **free** local mask refine (shared MaskEditor + edge tools), PNG/WebP/JPEG export |
| Nav / homepage | Entry points for both tools; Pop-Out/Poster remain flagged off |
| Billing | Dodo checkout/portal/webhook; INR 149/999 + USD 2.99/24.99 display; geo hint `/api/geo`; `DODO_LIVE_CHECKOUT_ENABLED` gate |
| Stripe | Removed API routes, `lib/stripe.ts`, `stripe` dependency, cancel fallback |
| SEO | robots, sitemap, public content pages, JSON-LD, noindex studio/account |
| Legal | `/privacy`, `/terms`, `/contact`, `/about` aligned with on-device processing |

## 2. Reused

- `@imgly/background-removal` (shared `lib/editor/segmentation.ts`)
- Mask editor component
- Supabase Auth / Google OAuth / profiles / Dodo webhook entitlement model
- Text Behind compose/export pipeline

## 3. Removed (customer-facing / Stripe)

- Stripe checkout, webhook, cancel routes and dependency
- Nav/SEO/pricing promotion of Pop-Out, Poster, Polaroid (source kept, `FEATURES` false)

## 4–5. Tests

| Gate | Status |
|------|--------|
| `npm run typecheck` | Run at delivery |
| `npm run lint` | Run at delivery |
| `npm run test` | Billing + SEO smoke + mask refinement unit tests |
| `npm run build` | Run at delivery |
| Dodo sandbox India/US prices | **Needs your keys** |
| Full browser E2E both tools | Manual |

## 6. Needs from you

- Supabase + Google OAuth
- Dodo test products + webhook + API keys
- Confirm `NEXT_PUBLIC_SITE_URL` production domain
- Set India localized prices in Dodo dashboard to ₹149 / ₹999
- Keep `DODO_LIVE_CHECKOUT_ENABLED=false` until clearance
- Replace `hello@fayframe.com` placeholders

## 6b. Mask refine (2026-12)

- Shared coordinate util + custom brush cursor (hardness-aware).
- Hardness replaces misnamed Softness; stroke interpolation + coalesced pointers.
- Free edge smooth / feather / expand / contract / halo clean / invert + presets.
- Docs: `MASK_REFINEMENT_IMPLEMENTATION.md`, `REMOVE_BACKGROUND_UX.md`, `EXPORT_ALPHA_QUALITY.md`, `REMOVE_BACKGROUND_QA.md`.

## 7. Still blocks proprietary “production ready”

- AGPL + IMG.LY obligations (`LICENSING_STATUS.md`)
- Live payment compliance / provider review
- Sandbox evidence for INR + USD renewals
- Human visual QA on both tools
