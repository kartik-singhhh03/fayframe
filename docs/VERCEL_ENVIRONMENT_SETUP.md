# Vercel environment setup

Never commit real secrets. Copy names from `.env.example`.

## Scopes

| Scope | Use |
| --- | --- |
| Development | Local `.env.local` |
| Preview | Vercel Preview URLs · Dodo **sandbox** · non-prod Supabase |
| Production | Custom domain · prod Supabase · live Dodo only after clearance |

## Variable groups

### Absolute URLs (emails + redirects)
- **`APP_BASE_URL`** (server) — single source of truth for sponsorship emails, admin links, and billing return URLs
  - Local: `http://localhost:3010`
  - Preview: set to the preview origin, or omit and rely on `VERCEL_URL`
  - Production: **`https://fayframe.com`** (required; localhost is rejected when `VERCEL_ENV=production`)
- Never trust the request `Host` header for absolute links

### Public (`NEXT_PUBLIC_*`) — **required on Preview + Production**
Without these, `next build` used to crash during SSG; the app now prerenders with placeholders, but **auth/Google sign-in will not work** until they are set for that Vercel environment.

- `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_APP_URL` — fallback origins when `APP_BASE_URL` is unset (no localhost in Production)
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` — assign to **Preview** and **Production** in Vercel → Settings → Environment Variables
- `NEXT_PUBLIC_ADSENSE_ENABLED` — **false** until Google approval + real unit IDs + CMP ready
- `NEXT_PUBLIC_ADSENSE_CLIENT` / `NEXT_PUBLIC_ADSENSE_SLOT` — real AdSense IDs only (never placeholders)
- `NEXT_PUBLIC_ADSENSE_ACCOUNT` — optional verification meta (`google-adsense-account`); defaults to CLIENT
- `NEXT_PUBLIC_ADSENSE_CMP_READY` — **false** until a Google-certified CMP (IAB TCF) is live
- `NEXT_PUBLIC_LOCAL_EDITOR` — **false** in Preview/Production
- `NEXT_PUBLIC_PRESENCE_DEMO` — never set in Production

### Server-only Supabase
- `SUPABASE_SERVICE_ROLE_KEY` (or `sb_secret_…`)
- `DATABASE_URL` / `DIRECT_URL` — migration tooling / ops only; prefer not exposing to all serverless routes

### Dodo Pro
- `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY`
- `DODO_PAYMENTS_ENVIRONMENT` = `test_mode` on Preview
- `DODO_PRODUCT_ID_PRO_MONTHLY` / `DODO_PRODUCT_ID_PRO_YEARLY`
- `DODO_LIVE_CHECKOUT_ENABLED` = `false` until clearance

### Dodo Sponsorship (separate product IDs)
- `DODO_SPONSOR_PRODUCT_ID`, `DODO_SPONSOR_LIVE_ENABLED=false`
- `SPONSOR_ADMIN_EMAILS`, storage bucket names
- Optional `RESEND_API_KEY`, `SPONSOR_MAIL_FROM`

### Cron / security
- `CRON_SECRET` — Bearer token for `/api/cron/housekeeping` (daily Hobby cron)

### Storage
- `SPONSOR_STORAGE_BUCKET_PRIVATE=sponsor-logos-private`
- `SPONSOR_STORAGE_BUCKET_PUBLIC=sponsor-logos-public`
- Buckets are created by SQL migration (env vars alone do **not** create them)
- Apply: `node scripts/apply-migrations.mjs`

## OAuth / redirects

For each environment URL, add to Supabase Auth redirect allowlist and Google OAuth:

- `{APP_URL}/auth/callback` (or your configured Supabase callback)
- Site URL matching that environment

Preview deployments need either a wildcard pattern Supabase supports or a fixed staging domain.

## Checklist

- [ ] Preview and Production secrets are different
- [ ] Live Dodo gates remain false until approved
- [ ] No Production secret is pasted into Preview
- [ ] `APP_BASE_URL` is `https://fayframe.com` on Production
- [ ] Preview `APP_BASE_URL` / `VERCEL_URL` is not localhost
- [ ] `NEXT_PUBLIC_APP_URL` matches the deployment host (or matches `APP_BASE_URL`)
