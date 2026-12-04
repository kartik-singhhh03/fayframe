# Email QA report — Resend production delivery

**Date:** 2026-12-04
**Domain:** mail.fayframe.com (verified)
**From:** `Fayframe <noreply@mail.fayframe.com>`

## Checklist

| # | Check | Result |
|---|--------|--------|
| 1 | Resend initialized server-side (`lib/sponsors/mail.ts` → `api.resend.com`) | **PASS** |
| 2 | Sender is `Fayframe <noreply@mail.fayframe.com>` | **PASS** (`SPONSOR_MAIL_FROM` + code default) |
| 3 | No API key exposed to client (`NEXT_PUBLIC_*` Resend env = none) | **PASS** |
| 4 | Online apply saves DB row before mail attempts | **PASS** (`insert` then `try/catch` mail) |
| 5 | Admin notification on apply | **PASS** (code path + live test to admin inbox) |
| 6 | Advertiser confirmation on apply | **PASS** (code path; subject/body fixed) |
| 7 | Request-changes email | **PASS** (admin `request_changes` → advertiser) |
| 8 | Approval + payment-link email | **PASS** (approve → `/advertise/pay` link; token email-only) |
| 9 | Rejection notification | **PASS** (reject → advertiser; no fake refund copy) |
| 10 | Mail failure does not delete applications | **PASS** (mail errors caught; row already committed) |
| 11 | Duplicate webhooks do not re-send billing/activation mail | **PASS** (`beginSponsorWebhookEvent` → `duplicate` before mail) |
| 12 | Errors logged without secrets/tokens | **PASS** (sanitized status/body; no bearer echo) |

## Live delivery test

Command: `node scripts/verify-resend-delivery.mjs`

| Field | Value |
|-------|--------|
| HTTP | 200 |
| Resend id | `01a2419d-4dfa-79d0-98a1-66206b9e23c7` |
| From | Fayframe \<noreply@mail.fayframe.com\> |
| To | configured `SPONSOR_ADMIN_EMAILS` (gmail) |
| Subject | Fayframe Resend delivery test — 2026-12-04T15:12:37.740Z |
| last_event | **sent** |
| Sponsorship created | No |
| Dodo charge | No |

## Code map

| Flow | File |
|------|------|
| Apply advertiser + admin | `app/api/sponsors/apply/route.ts` |
| Approve / changes / reject | `app/api/sponsors/admin/route.ts` |
| Resubmit → admin | `app/api/sponsors/guest/update/route.ts` |
| Activation / conflict / expire | `lib/sponsors/webhook.ts`, `lib/sponsors/service.ts` |
| Transport | `lib/sponsors/mail.ts` |

## Notes

- Without `RESEND_API_KEY`, mail falls back to console log; applications still persist.
- Contact mailto on `/advertise` uses `SPONSOR_CONTACT_EMAIL` (not Resend).
- Confirm the test message in Resend dashboard → Emails if inbox filtering delays Gmail.
