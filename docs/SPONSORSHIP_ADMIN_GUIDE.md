# Sponsorship admin guide

## Access

`/admin/sponsors` — email must appear in `SPONSOR_ADMIN_EMAILS` (server-side). No client `isAdmin` flag.

## Tabs

New requests · Changes requested · Approved — awaiting payment · Active · Rejected · Expired · Cancelled

## Actions

| Action | Effect |
|--------|--------|
| Approve | Reserves slot 48h, emails secure payment link — does **not** publish or charge |
| Request changes | Requires written instructions; advertiser edits via status link; returns to pending after resubmit |
| Reject | Requires reason; no refund (no payment collected yet); releases any hold |
| Edit before approval | Update creative/contact/slot while pending |
| Add request manually | Record email-channel applications into the same review workflow |
| Pause / Resume | Hide or restore an active sponsor |

Audit rows land in `sponsor_admin_audit_log`.

## Payment

Checkout is created only when the approved advertiser opens their payment link. Redirect success is not proof — wait for the signed Dodo webhook before go-live.

## Env

- `SPONSOR_ADMIN_EMAILS` — admin allowlist + notification targets
- `SPONSOR_CONTACT_EMAIL` — mailto on `/advertise` (“Prefer email?”)
