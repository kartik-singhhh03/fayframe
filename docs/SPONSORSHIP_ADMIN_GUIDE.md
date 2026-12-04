# Sponsorship admin guide

## Access

`/admin/sponsors` — email must appear in `SPONSOR_ADMIN_EMAILS` (server-side). No client `isAdmin` flag.

## Actions

| Action | Effect |
|--------|--------|
| Approve | Publishes logo when possible, activates slot, emails advertiser |
| Reject | Requires reason, hides ad, refunds initial payment via Dodo, cancels renewal |
| Pause | Hides ad immediately; billing period unchanged |
| Resume | Returns paused ad to active |

Audit rows land in `sponsor_admin_audit_log`.

## Refund failures

Application stays `rejected_refund_pending`; admin is emailed. Retry manually in Dodo; do not double-refund.
