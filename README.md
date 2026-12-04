# Fayframe

Fayframe ships two customer-facing tools:

1. **Text Behind Image** — `/studio` and `/text-behind-image`
2. **Remove Background** — `/remove-background`

Subject segmentation uses on-device `@imgly/background-removal` (shared helper). Payments are **Dodo only**.

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

- Landing: http://localhost:3000
- Text Behind editor: http://localhost:3000/studio
- Remove Background: http://localhost:3000/remove-background
- Pricing: http://localhost:3000/pricing

Set `NEXT_PUBLIC_LOCAL_EDITOR=true` to unlock Pro locally without auth. Guests can use the core Text Behind and Remove Background flows without an account.

## Billing

Dodo Payments only (Stripe removed). See `.env.example`, `docs/ENV_SETUP.md`, and `docs/DODO_SETUP.md`.

Keep `DODO_LIVE_CHECKOUT_ENABLED=false` until compliance clearance.

## Docs

- `docs/FINAL_MVP_REPORT.md`
- `docs/SEO_IMPLEMENTATION_REPORT.md`
- `docs/PRODUCTION_READINESS.md`
- `docs/LICENSING_STATUS.md` (AGPL + IMG.LY — do not claim proprietary clearance)

## Scripts

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```
