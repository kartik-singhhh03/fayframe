# Sponsorship billing flow

```
apply (draft)
  → reserve_slot RPC (held, 10 min)
  → Dodo checkoutSessions.create (metadata.kind=sponsorship)
  → checkout_pending
  → webhook payment/subscription success
  → pending_review  [NEVER grantProEntitlement]
  → admin approve → active
     or reject → rejected_refund_pending → refund → rejected_refunded
```

Late payment after slot reassigned → `slot_conflict_refund` + refund/cancel.

Cancel renewal → `cancel_at_period_end` → remain visible until period end → `expired` + release slot.

Webhook entry: `app/api/billing/webhook/route.ts` branches on `isSponsorshipWebhookPayload`.
