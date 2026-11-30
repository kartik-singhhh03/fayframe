# Dodo Payments — Sandbox Test Checklist

**Do not use live/production credentials.**  
**Do not paste secrets into the repo or chat logs.**

Environment: `DODO_PAYMENTS_ENVIRONMENT=test_mode`  
Webhook URL (local via tunnel): `https://<tunnel>/api/billing/webhook`

## Pre-flight

| # | Check | Done |
|---|---|---|
| 1 | Supabase SQL migration `20261130_fayframe_billing.sql` applied | ☐ |
| 2 | Test API key set in `.env.local` only | ☐ |
| 3 | Webhook signing key set in `.env.local` only | ☐ |
| 4 | Test product IDs mapped for starter/pro monthly/yearly | ☐ |
| 5 | Google OAuth redirect includes `/studio` | ☐ |
| 6 | `NEXT_PUBLIC_SITE_URL` matches local or staging host | ☐ |
| 7 | Return URL points to `/studio?billing=success` | ☐ |

## Checkout (server-side)

| # | Check | Expected |
|---|---|---|
| 8 | Unauthenticated `POST /api/billing/checkout` | 401 |
| 9 | Authenticated checkout with invalid `planKey` | 400 |
| 10 | Authenticated checkout with valid plan | Redirect to Dodo hosted checkout URL |
| 11 | Browser cannot force arbitrary product IDs | Server maps `planKey` → env product ID only |
| 12 | Metadata includes `supabase_user_id` + `plan_key` | Visible in Dodo dashboard/session |

## Webhooks

| # | Check | Expected |
|---|---|---|
| 13 | Invalid signature | 400, no DB grant |
| 14 | `subscription.active` | `profiles.paid=true`, Dodo IDs filled, status `active` |
| 15 | Replay same `webhook-id` | Idempotent; `billing_events` unique; no double side-effects |
| 16 | Delayed `subscription.renewed` after cancel attempt | Status stays coherent; no crash |
| 17 | `subscription.cancelled` / `expired` / `failed` | `paid=false`, status updated |
| 18 | Out-of-order events | Latest meaningful state; no throw |
| 19 | Success redirect alone (no webhook) | Must **not** be treated as entitlement source of truth |

## Customer portal

| # | Check | Expected |
|---|---|---|
| 20 | Portal without login | 401 |
| 21 | Portal before any purchase | 404 (no `dodo_customer_id`) |
| 22 | Portal after purchase | Opens Dodo portal for **that** profile’s customer only |
| 23 | Tampered customer_id in query | Ignored — server reads profile row only |

## Cancellation

| # | Check | Expected |
|---|---|---|
| 24 | Cancel via portal | Webhook updates entitlement |
| 25 | `cancel_at_period_end` if provided | Stored on profile when present |

## Regression after billing

| # | Check | Expected |
|---|---|---|
| 26 | Free user hit generation limit UI | Upgrade dialog / pricing |
| 27 | Pro user unlimited path | Upload allowed |
| 28 | Stripe legacy routes | Still present but unused in happy path |

## Sign-off

| Item | Status |
|---|---|
| Sandbox checkout verified | ☐ |
| Webhook idempotency verified | ☐ |
| Ready to remove Stripe | ☐ No — only after all above pass |
| Ready for live mode | ☐ No — separate go-live checklist |
| Ready for commercial launch claim | ☐ No — licensing + live billing incomplete |
