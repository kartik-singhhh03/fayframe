# Security report

## Findings addressed (2026-12-04)

### `public._fayframe_migrations`
- **Issue:** RLS disabled / migration ledger exposed in public schema.
- **Fix:** Migration `20261204_04_security_hardening.sql` enables RLS and **revokes** anon/authenticated grants.
- **Status:** PASS (applied via `apply-migrations.mjs`)

### `public.sponsor_public_active`
- **Issue:** Advisor flagged definer-style view risk.
- **Fix:** Recreated with `security_invoker = true`; anon granted **column-limited** SELECT on marketing fields only + row policy for `application_status = 'active'`.
- **Status:** PASS (verify in Supabase Advisor after refresh)

## Controls in place

- Pro vs Sponsor product IDs isolated; sponsorship never sets `profiles.paid`
- Webhooks verify signatures; DB idempotency tables
- Checkout rejects client-supplied prices/product IDs
- Live checkout gates default false
- Presence stores hashed session keys only
- Cron endpoint requires `Authorization: Bearer CRON_SECRET`
- Security headers: nosniff, referrer-policy, permissions-policy, frame options
- Studio/remove-bg COOP/COEP for WASM workers

## Remaining

| Item | Status |
| --- | --- |
| Full CSP enforce | NOT TESTED (needs report-only pass against editor workers) |
| Durable shared rate limit beyond process memory | PARTIAL (in-memory Map — document serverless caveat) |
| Next.js supported LTS | BLOCKED (still on 14.2.8) |
| Penetration test | NOT TESTED |

## Do not

- Disable Advisor checks to “clear” warnings
- Expose service role to the browser
- Put Production secrets on Preview
