# Sponsorship QA report — review-first checkout

## Expected behaviour

| Step | Expect |
|------|--------|
| Submit on `/advertise` | Saves `pending_review`, private logo, no Dodo session |
| Admin email | Brand, slot, pricing, short-lived logo preview, review link |
| Advertiser email | Confirmation + status link; “No payment has been taken” |
| Approve | Slot held 48h, payment email, status `approved_awaiting_payment` |
| Checkout before approve | Rejected by API |
| Pay link after approve | Creates sponsorship Dodo checkout with server product ID |
| Webhook | Activates only if approved + slot owned + product matches |
| Unpaid 48h | `approved_payment_expired`, slot freed, link invalid |
| Reject unpaid | `rejected`, no fake refund |
| Prefer email | mailto when `SPONSOR_CONTACT_EMAIL` set; setup hint otherwise |
| Manual add | Same pending_review queue |

## Isolation

- Pro product IDs / prices untouched
- Webhook must not call `grantProEntitlement`

## Commands

```bash
npx tsc --noEmit
npm run lint
npm test
npm run build
```

Do not make live Dodo payments while `DODO_SPONSOR_LIVE_ENABLED=false`.
