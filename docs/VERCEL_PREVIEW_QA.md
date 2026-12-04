# Preview QA

Localhost PASS ≠ Vercel PASS. Test the Preview URL.

## Smoke

- [ ] `/` hero, brand signature full **FAYFRAME**, sponsors (12), pricing teaser
- [ ] `/studio` upload → segment → text behind → export
- [ ] `/remove-background` cutout + checkerboard
- [ ] Google OAuth on Preview callback
- [ ] `/pricing` shows catalogue prices; checkout blocked or sandbox as configured
- [ ] `/advertise` apply flow (sandbox)
- [ ] `/api/health` returns ok
- [ ] Presence pill (real count or Ready — never fake)
- [ ] Mobile 390px: no horizontal scroll; wordmark complete

## Payments

- [ ] Pro checkout uses Pro product IDs only
- [ ] Sponsor checkout uses sponsor product ID only
- [ ] Webhook signature fails closed on tamper

## Logs

Inspect Vercel → Deployment → Functions for 4xx/5xx during the smoke pass.
