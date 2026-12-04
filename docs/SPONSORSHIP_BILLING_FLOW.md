# Sponsorship billing flow

Review-first (current):

```
apply online (or admin create_manual from email)
  → pending_review  [NO Dodo checkout, NO exclusive slot hold]
  → admin: approve | request_changes | reject

approve
  → sponsor_approve_for_payment RPC
  → slot held 48h (payment_deadline)
  → approved_awaiting_payment
  → email secure /advertise/pay#application.paymentToken

advertiser opens payment link
  → server revalidates approval, deadline, slot, product, pricing
  → Dodo checkoutSessions.create
      product_cart = DODO_SPONSOR_PRODUCT_ID
      discount_codes = [DODO_SPONSOR_LAUNCH_DISCOUNT_CODE] (FAYFRAMEFIRST)
      feature_flags.allow_discount_code = false
      metadata.kind = sponsorship
  → checkout_pending

webhook payment/subscription success (signed)
  → confirm sponsorship product + application + slot ownership
  → publish logo public copy
  → sponsor_activate_after_payment → active
  → activation email
  [NEVER grantProEntitlement / touch Pro billing]

unpaid after payment_deadline
  → approved_payment_expired
  → release slot atomically
  → invalidate payment token
  → notify advertiser
```

Request changes → `changes_requested` → advertiser updates via status link → back to `pending_review` (new approval required). Reject before payment → `rejected` (no refund).

Late payment after slot reassigned → `slot_conflict_refund` + refund/cancel.

Cancel renewal → `cancel_at_period_end` → remain visible until period end → `expired` + release slot.

Webhook entry: `app/api/billing/webhook/route.ts` branches on `isSponsorshipWebhookPayload`.

Pro subscriptions use separate Dodo products and must never share sponsor checkout metadata.
