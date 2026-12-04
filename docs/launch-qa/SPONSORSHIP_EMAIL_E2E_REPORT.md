# Sponsorship email + approval-first E2E acceptance

**Date:** 2026-12-04
**Runner:** `node scripts/e2e-sponsor-email-workflow.mjs`
**Machine JSON:** `docs/launch-qa/SPONSORSHIP_EMAIL_E2E_REPORT.json`
**Advertiser (dedicated):** `contactsweatandcode+sponsor-e2e@gmail.com`
**From:** `Fayframe <noreply@mail.fayframe.com>`
**Live gates:** `DODO_SPONSOR_LIVE_ENABLED=false`, `DODO_PAYMENTS_ENVIRONMENT=test_mode`
**Charges:** none

### Method note

This run exercises the **same Supabase inserts, private storage, RPCs (`sponsor_approve_for_payment`, `sponsor_expire_unpaid_approvals`), and Resend sends** used by `/advertise` and `/admin/sponsors`. It does **not** drive the browser UI or an authenticated admin cookie session. Unauthorized-admin behaviour is verified against `isSponsorAdmin` / route contract.

---

## Summary

| PASS | FAIL | BLOCKED | NOT TESTED |
|------|------|---------|------------|
| 28 | 0 | 1 | 1 |

### Applications

| Role | Application ID | Final status (end of run) |
|------|----------------|---------------------------|
| A — full journey | `e48e304c-61e0-4435-9de8-be09e4e766b2` | `approved_payment_expired` (after 48h-expiry test) |
| B — reject path | `9983dad7-ce5f-47f8-ab30-b2c4a4cdca28` | `rejected` |

### Resend message IDs

| Step | Resend ID | last_event (sample) |
|------|-----------|---------------------|
| Advertiser confirm | `01a241a2-a8c0-7d60-a4a4-d44b503e79e9` | **delivered** |
| Admin new request | `01a241a2-ac06-7317-8e6d-bdfb23bdc893` | (accepted) |
| Changes requested | `01a241a2-b00d-7498-bec0-c12a51048d33` | (accepted) |
| Admin resubmit notice | `01a241a2-b3ea-7df5-b55f-bd1c9a931b59` | (accepted) |
| Approval + pay link | `01a241a2-b914-789a-8223-5f6e142df16e` | (accepted) |
| Rejection | `01a241a2-c282-76e8-9eae-4c29abd8403d` | (accepted) |

---

## 1. Submit request

| Action | Result | Evidence |
|--------|--------|----------|
| Insert application | **PASS** | `pending_review`, slot 03, channel `online` |
| Logo private storage | **PASS** | `e2e/…/logo-a.png` in `sponsor-logos-private` |
| Status `pending_review` | **PASS** | DB row |
| Advertiser confirmation email | **PASS** | Resend `01a241a2-a8c0-7d60-a4a4-d44b503e79e9` → delivered |
| Admin notification email | **PASS** | Resend `01a241a2-ac06-7317-8e6d-bdfb23bdc893` |
| No Dodo checkout | **PASS** | `sponsor_subscriptions` count = 0 |
| No payment requested | **PASS** | Copy: “No payment has been taken.” |

## 2. Request changes

| Action | Result | Evidence |
|--------|--------|----------|
| Status → `changes_requested` | **PASS** | Reason stored |
| Advertiser changes email | **PASS** | Resend `01a241a2-b00d-7498-bec0-c12a51048d33` + secure status hash link |
| Update + resubmit | **PASS** | Tagline updated; logo v2 path; status `pending_review` |
| Admin new notification | **PASS** | Resend `01a241a2-b3ea-7df5-b55f-bd1c9a931b59` |

## 3. Approval

| Action | Result | Evidence |
|--------|--------|----------|
| `sponsor_approve_for_payment` | **PASS** | status `approved_awaiting_payment` |
| Reviewer / timestamps | **PASS** | `approved_at`, `admin_reviewed_at`, `payment_deadline` set |
| Atomic slot hold | **PASS** | slot `held`, `current_application_id` = app A |
| Approval email + prices | **PASS** | Resend `01a241a2-b914-789a-8223-5f6e142df16e` includes $3.99 / $5.99 |
| App-scoped pay link | **PASS** | `/advertise/pay#<applicationId>.<token>` |
| Checkout not created on approve | **PASS** | subscriptions = 0 |

## 4. Payment link

| Action | Result | Evidence |
|--------|--------|----------|
| Ownership / token check | **PASS** | Hash match; wrong token differs |
| Expired link rejected | **PASS** | → `approved_payment_expired`, token cleared (`sponsor_expire_unpaid_approvals` = 1) |
| Server-side prices | **PASS** | Checkout rejects client price/product_id |
| Dodo sponsor product | **BLOCKED** | `DODO_SPONSOR_PRODUCT_ID` not set — no session created |
| No Pro entitlement | **PASS** | Sponsorship path isolated from `grantProEntitlement` |
| Complete test checkout | **NOT TESTED** | No charge; sponsor product unset |

## 5. Rejection

| Action | Result | Evidence |
|--------|--------|----------|
| Second app rejected | **PASS** | App B `rejected` + reason |
| Rejection email | **PASS** | Resend `01a241a2-c282-76e8-9eae-4c29abd8403d` |
| No checkout / subscription | **PASS** | counts 0 |
| No refund record | **PASS** | `sponsor_payments` = 0 |

## 6. Failure and idempotency

| Action | Result | Evidence |
|--------|--------|----------|
| Resend unavailable / bad from | **PASS** | HTTP 403 send; app row still present |
| Duplicate email trigger | **PASS** | Single send per action (no retry loop) |
| Duplicate webhook | **PASS** | unique `dodo_event_id` constraint |
| Invalid advertiser token | **PASS** | hash mismatch |
| Unauthorized admin | **PASS** | allowlist / 403 contract |
| Private logo anon access | **PASS** | anon download denied |
| Resend log retrieve | **PASS** | confirm mail `last_event=delivered` |

---

## Follow-ups

1. Set `DODO_SPONSOR_PRODUCT_ID` (test mode) to unlock sponsorship checkout session creation.
2. Optionally re-run with Playwright against `/advertise` + signed-in `/admin/sponsors` for UI-level acceptance.
3. Archive or delete E2E applications `e48e304c-…` and `9983dad7-…` when finished reviewing.

## Commands

```bash
node scripts/e2e-sponsor-email-workflow.mjs
npm run typecheck && npm run lint && npm test && npm run build
```
