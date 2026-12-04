# Production checklist (manual)

Do **not** auto-deploy Production from this agent workflow.

## Before first Production promote

- [ ] Preview deployment green (build + runtime)
- [ ] Node 22.x on Vercel project (`engines.node` / Project Settings)
- [ ] Env vars scoped (Preview ≠ Production)
- [ ] Supabase Production project + migrations applied
- [ ] Google OAuth + redirect URLs for production domain
- [ ] Dodo webhook URL points to Production `/api/billing/webhook` (and sponsor webhook if separate)
- [ ] `DODO_LIVE_CHECKOUT_ENABLED=false` until clearance
- [ ] `DODO_SPONSOR_LIVE_ENABLED=false` until clearance
- [ ] `CRON_SECRET` set; daily `/api/cron/housekeeping` visible in Vercel dashboard (Hobby: once/day)
- [ ] Custom domain + SSL
- [ ] `NEXT_PUBLIC_APP_URL` / site URL = production origin
- [ ] Security Advisor warnings reviewed (`VERCEL_SECURITY_REPORT.md`)
- [ ] README / pricing / sponsor flows QA’d on phone + desktop

## Go-live day

- [ ] Promote specific Preview deployment (or merge approved branch)
- [ ] Smoke: homepage, studio, remove-bg, pricing, advertise, auth
- [ ] Confirm no live charges without intentional gate flip
- [ ] Watch Vercel function logs 30–60 minutes

## After clearance (payments)

- [ ] Flip live gates deliberately
- [ ] One real Pro sandbox→live dry run with small amount
- [ ] One sponsor sandbox journey
- [ ] Document rollback owner
