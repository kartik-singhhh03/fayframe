# Dodo Payments setup

Official docs: https://docs.dodopayments.com/

## Products (dashboard)

| Plan key (server) | Marketing | Env var |
|-------------------|-----------|---------|
| `pro_monthly` | USD $2.99 · IN ₹149 | `DODO_PRODUCT_ID_PRO_MONTHLY` |
| `pro_yearly` | USD $24.99 · IN ₹999 | `DODO_PRODUCT_ID_PRO_YEARLY` |

Configure Dodo **Localized Pricing** for country `IN` on both products. Do not trust browser locale for charge amount.

Never pass product IDs or prices from the browser. Checkout only accepts `planKey`.

## Endpoints

| Route | Role |
|-------|------|
| `POST /api/billing/checkout` | Authenticated hosted checkout |
| `POST /api/billing/webhook` | Signature-verified entitlement sync |
| `POST /api/billing/portal` | Customer portal (ownership checked) |

## Webhook

- URL: `{NEXT_PUBLIC_SITE_URL}/api/billing/webhook`
- Verify with `DODO_PAYMENTS_WEBHOOK_KEY` via SDK `unwrap` on **raw body**
- Idempotent via `billing_events.event_id`
- Source of truth for Pro — **not** `?billing=success`

Handled: `payment.succeeded`, `subscription.active|renewed|updated`, cancel/expire/fail/hold, `refund.succeeded`, `dispute.opened`.

## Adaptive currency

Fayframe does not hardcode FX. If Dodo Adaptive Currency is enabled for the account/products, checkout shows the provider’s localized amount. If not enabled for subscription products, document the dashboard limitation and keep USD catalogue prices.

Test with sandbox: USD, INR, EUR, GBP, CAD, AUD — confirm recurring currency persistence in Dodo dashboard.

## Live mode gate

1. Complete `docs/DODO_SANDBOX_TEST_CHECKLIST.md` (USD + INR)
2. Provider risk / legal review (ED investigation report 30 Nov 2026)
3. Set `DODO_PAYMENTS_ENVIRONMENT=live_mode` **and** `DODO_LIVE_CHECKOUT_ENABLED=true`
4. Stripe is removed — no fallback provider
