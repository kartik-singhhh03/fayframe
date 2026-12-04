# Fayframe — Promotional Campaigns QA

**Date:** 5 December 2026
**Route:** `/admin/promotions`
**Public API:** `/api/promotions/active`, `/api/promotions/event`
**Live payments:** **not enabled** (`DODO_LIVE_CHECKOUT_ENABLED=false`)

## 1. Architecture

Admin-managed `promo_campaigns` with server-side schedule evaluation, a fixed homepage/pricing banner (`PromoBanner`), optional verified Pro discount application at `/api/billing/checkout`, and privacy-conscious event analytics.

Entitlements still only change via verified Dodo webhooks. Banners never grant Pro.

## 2. Admin implementation

| Piece | Path |
| --- | --- |
| Nav | `components/admin/admin-nav.tsx` → Promotional Campaigns |
| Page | `app/admin/promotions/page.tsx` |
| UI | `components/admin/admin-promotions-client.tsx` |
| API | `app/api/admin/promotions/route.ts` (`requireSponsorAdmin`) |

Actions: create, edit, publish, pause, resume, archive, duplicate, delete (confirm), verify_discount, analytics.

## 3. Database

Migration: `supabase/migrations/20261205_00_promo_campaigns.sql`

- `promo_campaigns` — content, discount, CTA, schedule, placement, theme, social-proof settings
- `promo_campaign_audit_log`
- `promo_campaign_events` — impression / cta_click / dismiss / checkout_start / conversion
- Unique partial index: one **active** campaign per `placement`
- RPC `promo_campaigns_public_active(path)` — SECURITY DEFINER, schedule-gated

## 4. Authorization & security

- All mutate/list admin routes require `SPONSOR_ADMIN_EMAILS` via `requireSponsorAdmin`.
- Public endpoints never return raw payment PII.
- Client cannot supply discount codes or product prices to checkout.
- `FAYFRAMEFIRST` / sponsor launch codes rejected for Pro campaigns.

## 5. Public banner

- `components/promo/promo-banner.tsx` mounted from `SiteHeader` (marketing pages only).
- Hidden on `/studio`, `/remove-background`, `/admin`.
- Themes: forest_ivory / sage_cream / editorial_dark.
- Countdown only when `show_countdown` + real `ends_at`.
- Dismissal persisted per campaign id (+ end expiry).
- Reduced-motion: no shimmer / entrance animation.
- Layout offset via `--ff-promo-h` (no editor interference).

## 6. Discount validation

| Rule | Behavior |
| --- | --- |
| Type none | No code; publish OK |
| percentage/fixed | Code required; value validated |
| Sponsorship code | Blocked |
| Publish with discount | Requires `discount_verified=true` (admin “Verify discount” after confirming in Dodo) |
| Display prices | Derived from `FAYFRAME_PLANS` catalogue — not free-typed “proof” |

## 7. Genuine purchase social proof

`lib/promo-campaigns/purchase-metrics.ts`

- Hidden unless `DODO_PAYMENTS_ENVIRONMENT=live_mode`.
- Metrics: `active_pro_subscribers` (paid + active/trialing Dodo profiles) or `campaign_period_purchases` (distinct `billing_events` users in window).
- Count ≤ 0 or query failure → element hidden.
- **No admin override number. No Math.random.**

## 8. Tracking

Events in `promo_campaign_events` with visitor hash when available; impression soft-dedupe 30m.
Checkout starts recorded when `campaignId` accepted.
Conversions recorded from Pro grant webhook when `metadata.promo_campaign_id` present (idempotent billing_events still apply).

## 9. Payment gates (unchanged)

```
DODO_LIVE_CHECKOUT_ENABLED=false
DODO_SPONSOR_LIVE_ENABLED=false
DODO_PAYMENTS_ENVIRONMENT=test_mode (current account)
```

## 10. Test results

| Check | Result |
| --- | --- |
| Migration applied (`promo_campaigns`) | **PASS** |
| `node scripts/test-promo-campaigns.mjs` | **PASS** |
| Full `npm test` | **PASS** |
| Typecheck | **PASS** |
| Lint | **PASS** (pre-existing unrelated warnings) |
| Production build | **PASS** |
| Live filled discount redemption | **NOT TESTED** (Live Mode off) |
| Live social-proof count > 0 | **NOT TESTED** / hidden in test_mode (**PASS** by design) |
| Admin signed-in UI click-through | **NOT TESTED** (needs allowlisted session) |
| Responsive banner screenshots | **NOT TESTED** (publish a campaign first) |

## 11. Remaining blockers

1. Create a real Pro discount in Dodo for the selected product, then **Verify discount** before Publish.
2. Live Mode + verified purchases required before social proof can appear.
3. Keep checkout gates false until clearance.
4. Optional: add screenshot capture of banner on homepage after first publish.
