# Sponsorship storage setup

## Buckets
Created by migration `supabase/migrations/20261204_05_sponsor_storage_buckets.sql`:

| Bucket | Privacy | Max size | MIME |
| --- | --- | --- | --- |
| `sponsor-logos-private` | Private | 2 MB | png/jpeg/webp |
| `sponsor-logos-public` | Public read | 2 MB | png/jpeg/webp |

## Apply
```bash
node scripts/apply-migrations.mjs
```

Env (`.env.example`):
```
SPONSOR_STORAGE_BUCKET_PRIVATE=sponsor-logos-private
SPONSOR_STORAGE_BUCKET_PUBLIC=sponsor-logos-public
SUPABASE_SERVICE_ROLE_KEY=...
```

## Upload flow
1. Advertiser selects logo on `/advertise`
2. `POST /api/sponsors/logo` validates MIME/size/bytes
3. Server checks private bucket exists
4. Service-role upload to private path
5. Path stored on application; Dodo checkout continues
6. Admin approval copies optimized asset to public bucket

## Health check
`GET /api/sponsors/storage-health` — **admin emails only** (`SPONSOR_ADMIN_EMAILS`).

Never exposes secrets.
