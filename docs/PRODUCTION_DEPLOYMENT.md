# Production deployment

## Prerequisites

- [ ] `.env` secrets configured on host (see `ENV_SETUP.md`)
- [ ] Supabase migration applied
- [ ] Google OAuth production redirects
- [ ] Dodo **sandbox** checklist green; live mode only after legal/provider review
- [ ] AdSense client configured
- [ ] AGPL / IMG.LY obligations understood (`LICENSING_STATUS.md`) — do not claim proprietary clearance

## Deploy

1. Build: `npm run build`
2. Start: `npm start` (or platform Next.js adapter)
3. Set webhook URL in Dodo to `https://<domain>/api/billing/webhook`
4. Smoke: homepage → studio upload → export → Google login → sandbox checkout

## Post-deploy

- Confirm no Stripe live keys in use
- Confirm ads not on canvas / export / checkout
- Confirm LICENSE + licensing docs remain published with the source offer
