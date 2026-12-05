# Fayframe GA4 Consent Mode Fix

**Date:** 2026-12-05  
**Measurement ID:** `G-DY9S0WD31Q`  
**Site:** https://fayframe.com  
**Status:** Code fix complete locally — **not marked resolved** until Tag Assistant on production confirms Default + Update after deploy.

## Confirmed root cause

Tag Assistant reported **“Consent not configured” / “Default consent state has not been set yet”** because `gtag('consent', 'default', …)` lived inside a React `useEffect` in `GaRoot`.

That means:

1. Defaults ran only after client hydration.
2. Tag Assistant / Google’s consent diagnostic often never saw an on-page Default.
3. When GA eventually loaded after Accept, measurement could appear without a detectable prior Default.

Secondary issue: **Accept all** previously wrote `advertising: true`. Spec requires analytics grant without auto-granting ad storage.

## Exact files changed

| File | Change |
| --- | --- |
| `lib/analytics/consent-bootstrap-snippet.ts` | **New** — sync Consent Mode default (+ restore stored update) as plain JS |
| `components/analytics/consent-mode-bootstrap.tsx` | **New** — server-rendered inline `<script id="ff-consent-mode-default">` |
| `app/layout.tsx` | Mount `ConsentModeBootstrap` early in root layout |
| `components/analytics/ga-root.tsx` | Remove effect-based `consent default`; keep update + post-consent gtag load; `send_page_view: false` |
| `components/analytics/consent-provider.tsx` | Accept all → analytics only (`advertising: false`) |
| `components/analytics/consent-banner.tsx` | Clarify Accept all = analytics only |
| `scripts/test-analytics-consent.mjs` | Assert bootstrap + no default in GaRoot |
| `e2e/ga4-consent-mode.spec.ts` | **New** Playwright Consent Mode suite |
| `playwright.config.ts` | Ensure GA env for e2e webServer |

## Consent default implementation

Server-rendered inline script (not `useEffect`):

- `dataLayer` init
- `gtag` command queue (does not overwrite existing)
- `gtag('consent', 'default', { analytics_storage/ad_storage/ad_user_data/ad_personalization: 'denied', wait_for_update: 500 })`
- If `ff_consent_v1` has `decided: true`, immediately `gtag('consent', 'update', …)` from stored categories

## Consent update implementation

- Banner / Customize / Cookie preferences → `writeConsent` → `ff-consent-changed`
- `GaRoot` calls `gtag('consent', 'update', toGtagConsent(consent))` on consent changes
- GA `gtag/js` loads only when `canLoadGa() && decided && analytics === true`
- Before `config`: re-assert update; `send_page_view: false`; manual `page_view` once
- SPA route changes: additional `page_view` only while analytics still granted
- Withdrawal: `analytics_storage: denied`, Script unmounted, `track()` / `trackPageView()` no-op

## GTM versus gtag findings

| ID | Finding |
| --- | --- |
| `G-DY9S0WD31Q` | Intentional direct gtag.js destination (Fayframe) |
| `GTM-MF6KQKNV` | **Not installed** in Fayframe source (`app/`, analytics components, AdSense). Tag Assistant may show related/account container IDs; no on-page GTM snippet found |

Also present (unrelated to GA4 Consent Mode): `@vercel/analytics` / Speed Insights — not a second GA4/gtag install.

No second GTM container added. No duplicate GA snippet added.

## Duplicate tracking checks

- Single `config` per accepted session (`configuredRef`)
- `send_page_view: false` avoids automatic + manual double page_view
- Before Accept: no `gtag/js` network (e2e)
- After revoke: soft navigation does not add further `page_view` events (e2e)

## Browser evidence (local)

On `localhost` after fix:

- `#ff-consent-mode-default` present in DOM
- `dataLayer` consent commands: `default` then (if stored) `update`
- After Accept: `gtag/js?id=G-DY9S0WD31Q` loads; `analytics_storage: granted`; ads remain denied

## Test results

| Check | Result |
| --- | --- |
| `node scripts/test-analytics-consent.mjs` | PASS |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (pre-existing unrelated warnings only) |
| `npm run build` | PASS |
| `npm test` | PASS |
| Playwright `e2e/ga4-consent-mode.spec.ts` | **6/6 PASS** |

## Deployment requirements

Production still needs:

```
NEXT_PUBLIC_GA_ENABLED=true
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DY9S0WD31Q
```

Then **redeploy** Vercel Production so the inline Consent Mode bootstrap ships.

Payment gates unchanged / must stay false:

- `DODO_LIVE_CHECKOUT_ENABLED=false`
- `DODO_SPONSOR_LIVE_ENABLED=false`

AdSense remains off.

## Remaining Tag Assistant manual verification (production)

After deploy, without ad blocker:

1. Fresh session → Consent tab shows **On-page Default** all denied (no “Consent not configured”).
2. Accept analytics → **On-page Update** with `analytics_storage: granted` and ad signals denied.
3. Hits Sent / network shows `page_view`.
4. Reject path leaves analytics denied and does not load `gtag/js`.
5. Confirm Realtime receives the test visit.

**Do not mark the Tag Assistant defect closed until those production checks pass.**

## Git

Fix is local only until explicitly committed/pushed. Do not stage `.env*` / secrets.
