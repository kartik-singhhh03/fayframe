# Sponsorship product spec

## Product

**Sponsor a spot** — `/advertise`

Twelve exclusive homepage frames + rotating tool-page placements (Text Behind landing, Remove Background). Clear **Sponsored** disclosure. Dodo recurring subscription separate from Fayframe Pro.

## Pricing (founding, all slots)

| Region | First month | Then |
|--------|-------------|------|
| International | $3.99 | $5.99/mo |
| India | ₹199 | ₹299/mo |

## Flow

Select slot → creative form → live desktop/mobile preview (shared `SponsorCard`) → 10-minute atomic hold → Dodo checkout → webhook → `pending_review` → admin approve → live.

## States

See `lib/sponsors/types.ts` (`SPONSOR_STATUS_TRANSITIONS`).

## Non-goals

- Guaranteed impressions/clicks
- SEO backlink sales
- Pro entitlement from sponsorship
- Stripe/other processors
