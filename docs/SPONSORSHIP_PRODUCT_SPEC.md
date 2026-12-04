# Sponsorship product spec

## Product

**Sponsor a spot** — `/advertise`

Twelve exclusive homepage frames + rotating tool-page placements (Text Behind landing, Remove Background). Clear **Sponsored** disclosure. Dodo recurring subscription separate from Fayframe Pro.

## Pricing (founding, all slots)

| Region | First month | Then |
|--------|-------------|------|
| International | $3.99 | $5.99/mo |
| India | ₹199 | ₹299/mo |

Payment is requested only after approval.

## Flow

1. Advertiser submits online (or emails → admin **Add request manually**).
2. Application enters `pending_review` — free, no checkout, no exclusive slot hold.
3. Admin approves → 48h slot hold + secure Dodo payment link emailed.
4. Advertiser pays via `/advertise/pay` → webhook verifies → logo published → `active`.

Multiple pending requests may share a preferred slot; only one approval acquires it.

## States

See `lib/sponsors/types.ts` (`SPONSOR_STATUS_TRANSITIONS`), including
`pending_review`, `changes_requested`, `approved_awaiting_payment`,
`approved_payment_expired`, `active`, `rejected`.

## Non-goals

- Guaranteed impressions/clicks
- SEO backlink sales
- Pro entitlement from sponsorship
- Stripe/other processors
- Charging before admin approval
