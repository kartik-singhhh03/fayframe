# Sponsorship setup

## Migrations

Apply through `20261204_11_sponsor_review_first.sql` (review-first states, 48h approval hold RPCs).

```bash
node scripts/apply-migrations.mjs
```

## Buckets

| Bucket | Privacy | Max size | MIME |
| --- | --- | --- | --- |
| `sponsor-logos-private` | Private | 2 MB | png/jpeg/webp (+ sanitized SVG upload path) |
| `sponsor-logos-public` | Public read | 2 MB | png/jpeg/webp |

## Env (`.env.example`)

```
SPONSOR_STORAGE_BUCKET_PRIVATE=sponsor-logos-private
SPONSOR_STORAGE_BUCKET_PUBLIC=sponsor-logos-public
SPONSOR_ADMIN_EMAILS=you@example.com
SPONSOR_CONTACT_EMAIL=sponsors@example.com
DODO_SPONSOR_PRODUCT_ID=...
DODO_SPONSOR_LAUNCH_DISCOUNT_CODE=...
DODO_SPONSOR_LIVE_ENABLED=false
DODO_PAYMENTS_ENVIRONMENT=test_mode
SUPABASE_SERVICE_ROLE_KEY=...
RESEND_API_KEY=...
```

Keep `DODO_SPONSOR_LIVE_ENABLED=false` until clearance. Never reuse Pro product IDs.

## Upload flow

1. Advertiser selects logo on `/advertise`
2. `POST /api/sponsors/logo` validates MIME/size/bytes
3. Service-role upload to private path
4. Apply stores `pending_review` (no checkout)
5. After **payment webhook** following approval, logo is copied to the public bucket

## Health check

`GET /api/sponsors/storage-health` — **admin emails only** (`SPONSOR_ADMIN_EMAILS`).
