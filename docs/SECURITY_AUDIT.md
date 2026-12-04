# Fayframe Security Audit

Last updated: 2026-12-04

## `public.sponsor_public_active` (resolved)

### Inspection (PostgreSQL 17.12)

| Item | Value |
| --- | --- |
| Owner | `postgres` |
| `reloptions` | `security_invoker=true` |
| Kind | view (`relkind=v`) |
| Client grants | **SELECT only** to `anon`, `authenticated` |
| Definition columns | `id`, `slot_number`, `brand_name`, `tagline`, `logo_public_url`, `destination_url`, `campaign_start`, `campaign_end` |

View SQL (allowlist — no `SELECT *`):

```sql
SELECT
  a.id,
  a.slot_number,
  a.brand_name,
  a.tagline,
  a.logo_public_url,
  a.destination_url,
  a.campaign_start,
  a.campaign_end
FROM public.sponsor_applications a
JOIN public.sponsor_slots s ON s.id = a.slot_id
WHERE a.application_status = 'active'
  AND s.status = 'active'
  AND s.current_application_id = a.id
  AND a.logo_public_url IS NOT NULL
  AND (a.campaign_start IS NULL OR a.campaign_start <= now())
  AND (a.campaign_end IS NULL OR a.campaign_end > now());
```

### Prior FAIL

Acceptance previously failed because `security_invoker` required SELECT on join column `slot_id`, which was missing from anon column grants → `permission denied for table sponsor_applications`.

Supabase Advisor also flags SECURITY DEFINER views; this view is explicitly `security_invoker=true` (not definer).

### Fix migrations

1. `20261204_08_hobby_cron_db_time.sql` — granted anon `SELECT (slot_id)` + DB-time eligibility filters.
2. `20261204_09_sponsor_public_view_secure.sql` — `ALTER VIEW … SET (security_invoker=true)`; revoked write grants on the view and `sponsor_slots`; column allowlists; tightened public RLS for `anon` + `authenticated`.
3. `20261204_10_sponsor_payment_client_grants.sql` — authenticated may SELECT payments/subscriptions only (no client DML).

### Anon column allowlist on `sponsor_applications`

`id`, `slot_id` (join key only), `slot_number`, `brand_name`, `tagline`, `logo_public_url`, `destination_url`, `campaign_start`, `campaign_end`, `application_status`.

**Not granted to anon:** `contact_email`, `access_token_hash`, `logo_private_path`, Dodo IDs, payment fields, rejection reasons, admin notes, etc.

### RLS

- Enabled on `sponsor_applications`, `sponsor_slots`, `sponsor_payments`, `sponsor_subscriptions`.
- Public SELECT policy requires active status, public logo, non-expired campaign, and slot ownership match.
- Pending/rejected/private applications are not readable by anon.

### Real anon-key evidence (`scripts/test-sponsor-public-anon.mjs`)

| Check | Result |
| --- | --- |
| Read approved active via view | PASS |
| Pending hidden from view | PASS |
| `contact_email` on view | PASS (column absent) |
| Email / token / private path columns | PASS (permission denied) |
| Payments / subscriptions | PASS (permission denied) |
| Insert applications / update slots | PASS (permission denied) |
| `security_invoker=true` | PASS |

Acceptance suite: `anon_can_read_public_sponsor_view` → **PASS**.

## Other controls

See also `docs/VERCEL_SECURITY_REPORT.md`.

- Pro vs sponsorship billing isolation
- Signed Dodo webhooks + idempotency
- Cron Bearer `CRON_SECRET`
- Presence: hashed session keys only
- `_fayframe_migrations`: RLS on, no client grants

## Remaining

| Item | Status |
| --- | --- |
| Full CSP enforce | NOT TESTED |
| Durable shared rate limit | PARTIAL (in-memory) |
| Next.js supported LTS | BLOCKED (14.2.8) |
| Penetration test | NOT TESTED |
