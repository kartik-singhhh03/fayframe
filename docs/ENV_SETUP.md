# Environment setup

Copy `.env.example` → `.env.local`. Never commit secrets.

## 1. Application environment

| Variable | Where | Purpose |
|----------|-------|---------|
| `NEXT_PUBLIC_SITE_URL` | App host | Canonical site URL (OAuth redirect base, return URLs) |
| `NEXT_PUBLIC_LOCAL_EDITOR` | App host | `true` unlocks local editor without auth (dev only) |
| `NEXT_PUBLIC_SUPABASE_URL` | App host | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | App host | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | App host (secret) | Webhook entitlement writes |
| `DODO_PAYMENTS_API_KEY` | App host (secret) | Dodo API |
| `DODO_PAYMENTS_WEBHOOK_KEY` | App host (secret) | Webhook signature verify |
| `DODO_PAYMENTS_ENVIRONMENT` | App host | `test_mode` or `live_mode` |
| `DODO_PAYMENTS_RETURN_URL` | App host | Post-checkout return (not entitlement source of truth) |
| `DODO_PRODUCT_ID_PRO_MONTHLY` | App host | Server map for $2.99/mo product |
| `DODO_PRODUCT_ID_PRO_YEARLY` | App host | Server map for yearly product |
| `DODO_LIVE_CHECKOUT_ENABLED` | App host | Must be `true` to allow `live_mode` checkout; keep `false` until clearance |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | App host | AdSense client id |

India localized amounts (₹149 / ₹999) are configured in the **Dodo dashboard**, not calculated in the browser. Reference minor units: 14900 / 99900 paise.

## 2. Supabase dashboard

- Create project; apply `supabase/migrations/20261130_fayframe_billing.sql`
- Auth → Providers → Google
- Redirect URLs: `{SITE}/auth/callback` (or Supabase helper callback) + `{SITE}/studio`
- RLS on `profiles` / `billing_events` as defined in migration

## 3. Google Cloud OAuth

- Create OAuth client (Web)
- Authorized redirect URIs: Supabase callback URL from dashboard
- Paste Client ID/Secret into Supabase Google provider settings

## 4. Dodo dashboard

- Create **Pro Monthly** ($2.99) and **Pro Yearly** ($24.99) products
- Copy product IDs into `DODO_PRODUCT_ID_PRO_*`
- Webhook endpoint: `{SITE}/api/billing/webhook`
- Use **test** API + webhook keys until sandbox checklist passes
- Adaptive currency: enable in Dodo if available; do not hardcode FX rates in Fayframe

## 5. AdSense

- Keep `NEXT_PUBLIC_ADSENSE_ENABLED=false` until Google approves fayframe.com and a real Display unit exists
- Publisher client id → `NEXT_PUBLIC_ADSENSE_CLIENT` (no placeholders)
- Homepage slot → `NEXT_PUBLIC_ADSENSE_SLOT` (homepage only — not canvas / checkout / pricing)
- Verification meta can use `NEXT_PUBLIC_ADSENSE_ACCOUNT` (or CLIENT) without enabling ads
- Set `NEXT_PUBLIC_ADSENSE_CMP_READY=true` only after a Google-certified CMP (IAB TCF) is integrated
- See `docs/launch-qa/FAYFRAME_ADSENSE_SETUP.md`

## Provider risk note

Public reporting (30 Nov 2026) referenced an Indian Enforcement Directorate investigation involving Dodo Payments. Keep `test_mode`, do not enable live payouts, and obtain written provider clarification + independent legal review before production charges.
