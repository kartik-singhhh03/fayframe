# Email production URL audit — Fayframe sponsorship

**Date:** 2026-12-04
**Goal:** Absolute links in sponsorship / billing emails must never ship `localhost` (or loopback) to real advertisers.

## Source of truth

| Priority | Variable / signal | Notes |
| --- | --- | --- |
| 1 | `APP_BASE_URL` | Server-preferred; set explicitly per environment |
| 2 | `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_APP_URL` | Fallbacks only |
| 3 | `VERCEL_URL` | Preview / non-production Vercel when explicit unset |
| 4 | `https://fayframe.com` | Vercel **Production** when explicit unset |
| 5 | `http://localhost:3010` | Local default only — **never** when `VERCEL_ENV=production` |

Implementation: `lib/app-base-url.ts` (`getAppBaseUrl`, `absoluteAppUrl`, `resolveBillingReturnUrl`, `urlContainsLocalhost`).

Link builders (all go through `absoluteAppUrl`):

- `buildGuestExchangeUrl` → `/advertise/status#…`
- `buildApprovalPaymentUrl` → `/advertise/pay#…`
- `buildAdminReviewUrl` → `/admin/sponsors?application=…`
- Sponsor checkout `return_url` → `/advertise/status?checkout=success&application=…`
- Pro checkout `return_url` → `resolveBillingReturnUrl("/studio?billing=success")`

Emails include HTML CTAs whose **`href` attribute** is the same absolute URL as the text body (`sponsorMailHtml` in `lib/sponsors/mail.ts`).

**Not used for absolute links:** incoming `Host` header.

## Generated URLs by environment

Tokens below are **placeholders** (`APP_ID.TOKEN`). Real emails use high-entropy base64url tokens in the URL hash only.

### Local (`APP_BASE_URL=http://localhost:3010`)

| Link | Absolute URL |
| --- | --- |
| Status / edit | `http://localhost:3010/advertise/status#APP_ID.TOKEN` |
| Payment | `http://localhost:3010/advertise/pay#APP_ID.TOKEN` |
| Admin review | `http://localhost:3010/admin/sponsors?application=APP_ID` |
| Sponsor checkout return | `http://localhost:3010/advertise/status?checkout=success&application=APP_ID` |
| Pro billing return | `http://localhost:3010/studio?billing=success` |

### Vercel Preview (`VERCEL_ENV=preview`, `VERCEL_URL=fayframe-git-abc.vercel.app`, no `APP_BASE_URL`)

| Link | Absolute URL |
| --- | --- |
| Status / edit | `https://fayframe-git-abc.vercel.app/advertise/status#APP_ID.TOKEN` |
| Payment | `https://fayframe-git-abc.vercel.app/advertise/pay#APP_ID.TOKEN` |
| Admin review | `https://fayframe-git-abc.vercel.app/admin/sponsors?application=APP_ID` |
| Pro billing return | `https://fayframe-git-abc.vercel.app/studio?billing=success` |

If Preview sets `APP_BASE_URL=https://custom-preview.example.com`, that origin wins over `VERCEL_URL`.

### Vercel Production (`APP_BASE_URL=https://fayframe.com` or unset + `VERCEL_ENV=production`)

| Link | Absolute URL |
| --- | --- |
| Status / edit | `https://fayframe.com/advertise/status#APP_ID.TOKEN` |
| Payment | `https://fayframe.com/advertise/pay#APP_ID.TOKEN` |
| Admin review | `https://fayframe.com/admin/sponsors?application=APP_ID` |
| Sponsor checkout return | `https://fayframe.com/advertise/status?checkout=success&application=APP_ID` |
| Pro billing return | `https://fayframe.com/studio?billing=success` |

Production rules enforced by tests:

- `APP_BASE_URL=http://localhost:3010` with `VERCEL_ENV=production` → **throws**
- `VERCEL_URL=*.vercel.app` on production without explicit `APP_BASE_URL` → still **`https://fayframe.com`**
- `DODO_PAYMENTS_RETURN_URL` pointing at localhost while `APP_BASE_URL=https://fayframe.com` → **ignored**; return URL uses fayframe.com
- Any generated production href containing `localhost` / `127.0.0.1` → **test failure**

## Email coverage

| Email | CTA / URL field | Builder |
| --- | --- | --- |
| Advertiser application confirmation | Status link | `buildGuestExchangeUrl` |
| Admin new-application notification | Admin review | `buildAdminReviewUrl` |
| Request changes | Edit / status link | `buildGuestExchangeUrl` |
| Admin resubmit notification | Admin review | `buildAdminReviewUrl` |
| Approval / payment | Pay link | `buildApprovalPaymentUrl` |
| Rejection | (no app deep link) | — |
| Sponsorship activated | Status link | `buildGuestExchangeUrl` |

Private storage signed URLs (admin-only logo preview) remain short-lived Supabase URLs and are **not** rewritten through `APP_BASE_URL`.

## Token security

| Check | Result |
| --- | --- |
| Entropy | `randomBytes(32)` → base64url (~256-bit) |
| Storage | SHA-256 hash only (`access_token_hash`, `payment_token_hash`) |
| Ownership | Cookie / hash payload is `applicationId.token`; payment checkout compares hash on that row |
| Cross-application reuse | Wrong application hash mismatch → denied |
| Expiration | Access TTL 90d; payment deadline ~48h; expired payment tokens cleared by housekeeping |
| URL placement | Fragment (`#`) only — not query string / referrer |
| Logging | Mail logs subject + recipient; raw tokens not written to audit meta |
| QA exposure | E2E apps `e48e304c-…` and `9983dad7-…` payment tokens cleared and access hashes rotated (`scripts/invalidate-e2e-sponsor-tokens.mjs`) |

## Route expectations

| Route | Expected |
| --- | --- |
| `/advertise/status#id.token` | Loads; exchanges guest access for valid token |
| `/advertise/pay#id.token` | Loads checkout for matching approved application |
| Invalid token | Rejected |
| Expired payment token | Rejected / cleared |
| Another advertiser’s application | Denied (hash + ownership checks) |

## Vercel configuration checklist

- [ ] Production `APP_BASE_URL=https://fayframe.com`
- [ ] Preview `APP_BASE_URL` = preview origin **or** rely on `VERCEL_URL`
- [ ] Production `NEXT_PUBLIC_SITE_URL` / `NEXT_PUBLIC_APP_URL` = `https://fayframe.com` (no localhost)
- [ ] Production `DODO_PAYMENTS_RETURN_URL` origin matches `https://fayframe.com` (or leave unset)
- [ ] Do **not** commit `.env.local`

## Automated verification

```bash
node scripts/test-app-base-url.mjs
npm test
npm run typecheck
npm run lint
npm run build
```

Production gate: `scripts/test-app-base-url.mjs` fails if any production-simulated email href contains localhost / `127.0.0.1` or an unintended host.
