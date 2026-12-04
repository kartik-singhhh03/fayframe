# Fayframe — Pro checkout modal fix

**Date:** 5 December 2026  
**Scope:** Studio “Choose your plan” modal + shared Pro CTA gating  
**Live gates:** `DODO_LIVE_CHECKOUT_ENABLED=false`, `DODO_SPONSOR_LIVE_ENABLED=false` (unchanged)

## Production diagnosis

`GET https://fayframe.com/api/health` (Cache-Control: `no-store`):

| Field | Value |
| --- | --- |
| paymentsEnvironment | `live_mode` |
| liveProCheckout | `false` |
| liveSponsorCheckout | `false` |
| proCheckoutAvailable | `false` |
| merchantVerification | `unconfirmed` |

**Root cause:** Server readiness was correct (`proCheckoutAvailable: false`). The Studio `PayDialog` still rendered an enabled **Upgrade to Pro** button and posted `/api/billing/checkout`, which correctly returned **403**. Axios surfaced `Request failed with status code 403` in the toast.

This was a **frontend availability integration gap**, not a stale health cache or wrong Vercel env for the live gates.

## Fixes

1. **`useProCheckoutAvailable`** — shared hook reading `/api/health` → `checks.proCheckoutAvailable` (fail-closed).
2. **`PayDialog`** — disables Upgrade when unavailable; shows customer-safe status copy; no checkout POST from a disabled CTA.
3. **`resolveCheckoutClientError`** — maps 401/403/503/`merchant_not_live`/raw Axios messages to safe copy + codes.
4. **Pricing page** — sanitized errors + auth redirect; still health-gated.
5. **Account dashboard** — messaging uses `proCheckoutAvailable === true` only (no permissive fallback).
6. **Sponsor pay landing** — sanitizes disabled-checkout / merchant errors; free apply remains available.
7. **Server enforcement unchanged** — `/api/billing/checkout` and `/api/sponsors/checkout` still reject when readiness is false.

## Corrected Pro purchase surfaces

| Surface | Behaviour when Pro unavailable |
| --- | --- |
| Studio PayDialog Upgrade | Disabled + status message |
| Pricing Get Pro | Disabled / unavailable label |
| Account “Explore Fayframe Pro” | Links to pricing (gated there); copy explains unavailable |
| Header / teaser “Get Pro” | Navigates to `/pricing` (checkout gated on that page) |
| Remove-bg Get Pro link | Same — pricing page gate |
| Direct API POST | 403 `checkout_disabled` |

## Customer-facing disabled message

> Pro checkout is temporarily unavailable while billing setup is being finalized. Free creative tools remain available.

## Verification notes

- Production health confirms gates false / Pro unavailable.
- No Live checkout performed.
- Auth-required upgrades redirect to Google login via `/account?next=…`.
