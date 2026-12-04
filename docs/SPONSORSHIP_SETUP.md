# Sponsorship setup (Dodo + Supabase)

## 1. Apply database migration

Run in Supabase SQL editor **in order**:

1. `supabase/migrations/20261204_fayframe_sponsorship.sql`
2. `supabase/migrations/20261204_sponsor_guest_access.sql` (legacy plaintext column; superseded by hash)
3. `supabase/migrations/20261204_sponsor_access_token_hash.sql` (SHA-256 hashes + expiry; drops plaintext)
4. Optionally `supabase/migrations/20261204_sponsor_storage_policies.sql`

Creates 12 slots, applications, subscriptions, payments, webhook ledger, daily stats, audit log, and RPCs:
- `sponsor_reserve_slot`
- `sponsor_release_expired_holds`
- `sponsor_activate_approved`
- view `sponsor_public_active`

Guest ownership: `access_token_hash` + `access_token_expires_at` only — never store plaintext tokens.

## 2. Storage buckets

Create two buckets:

| Bucket env | Suggested name | Public |
|------------|----------------|--------|
| `SPONSOR_STORAGE_BUCKET_PRIVATE` | `sponsor-logos-private` | No |
| `SPONSOR_STORAGE_BUCKET_PUBLIC` | `sponsor-logos-public` | Yes |

**Verification checklist (Dashboard → Storage):**
- Private bucket: Public access **off**; uploads only via service role (Next.js logo API).
- Public bucket: Public read **on** for live logos after admin approve.
- File size limit ≤ 2 MB; allow `image/png`, `image/jpeg`, `image/webp`, `image/svg+xml`.
- Apply optional policies from `20261204_sponsor_storage_policies.sql` after review — do not run destructive bucket deletes.

## 3. Dodo product (separate from Pro)

1. Create a **monthly recurring** product for Fayframe Sponsorship.
2. Base catalogue USD **$5.99**/month.
3. Add India localized price **₹299**/month.
4. Create a first-cycle discount: USD **$2.00** off / INR **₹100** off (first billing only, sponsorship product only).
5. Copy product ID → `DODO_SPONSOR_PRODUCT_ID`.
6. Copy discount code → `DODO_SPONSOR_LAUNCH_DISCOUNT_CODE`.

**Do not reuse** `DODO_PRODUCT_ID_PRO_MONTHLY` / `YEARLY`.

## 4. Environment

See `.env.example` sponsorship block.

Keep:

```
DODO_SPONSOR_LIVE_ENABLED=false
DODO_LIVE_CHECKOUT_ENABLED=false
```

until sandbox + compliance clearance.

Set `SPONSOR_ADMIN_EMAILS=you@fayframe.com` (comma-separated).

Optional email: `RESEND_API_KEY`, `SPONSOR_MAIL_FROM`.

## 5. Webhook

Reuse existing endpoint `/api/billing/webhook`.

Sponsorship events are detected via metadata `kind=sponsorship` / product ID and **never** call `grantProEntitlement`.

## 6. Smoke path

1. Open `/advertise` **without** a Fayframe account.
2. Upload logo → apply → checkout (test mode). HttpOnly cookie is set; status email contains a private link to `/advertise/status`.
3. Pay in Dodo sandbox.
4. Confirm application `pending_review` (ad still hidden).
5. Open `/admin/sponsors` as allowlisted admin → Approve or Reject + refund.
6. On approve: confirm homepage frame live + tool placements.
7. Click card → `/go/sponsor/[id]` redirect + click count.
8. Keep `DODO_SPONSOR_LIVE_ENABLED=false` until clearance.
