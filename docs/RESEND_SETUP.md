# Resend setup (Fayframe sponsorship email)

## Domain

Verified sending domain: **mail.fayframe.com**

Recommended From address:

```
Fayframe <noreply@mail.fayframe.com>
```

## Environment (server-only)

| Variable | Purpose |
|----------|---------|
| `RESEND_API_KEY` | Resend API key — **never** `NEXT_PUBLIC_` |
| `SPONSOR_MAIL_FROM` | From header (`Fayframe <noreply@mail.fayframe.com>`) |
| `SPONSOR_ADMIN_EMAILS` | Comma-separated admin inboxes for new-request alerts |
| `SPONSOR_CONTACT_EMAIL` | Public mailto target on `/advertise` (“Prefer email?”) |

Copy from `.env.example` into `.env.local` and Vercel **Production / Preview / Development**.

## Implementation

- Module: `lib/sponsors/mail.ts`
- Transport: Resend HTTP `POST https://api.resend.com/emails`
- Fallback without API key: console log only (`mode: "log"`) — apps still save
- Errors are logged without API keys or bearer tokens

## When emails send

| Event | Recipients | Subject (pattern) |
|-------|------------|-------------------|
| Online apply | Advertiser | We received your Fayframe sponsorship request |
| Online apply | `SPONSOR_ADMIN_EMAILS` | New Fayframe sponsorship request — [Brand] |
| Request changes | Advertiser | Fayframe sponsorship — changes requested |
| Approve | Advertiser | Your Fayframe sponsorship request has been approved! |
| Reject | Advertiser | Fayframe sponsorship application update |
| Guest resubmit | Admins | Updated Fayframe sponsorship request — [Brand] |
| Payment activated (webhook) | Advertiser + admins | Live / admin notice |
| Unpaid approval expired | Advertiser | payment window expired |

Applications are **inserted before** notification attempts. Mail failure never deletes an application.

## Verify delivery

```bash
node scripts/verify-resend-delivery.mjs
```

Then confirm the message in [Resend → Emails](https://resend.com/emails).

## Isolation

- Pro / Dodo billing emails are separate; this module is sponsorship-focused.
- Duplicate Dodo webhooks are claimed idempotently before sponsor activation mail.
