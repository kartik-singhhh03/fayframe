# Fayframe Phase 0 — Backup & Audit

**Date:** 30 Nov 2026  
**Branch:** `fayframe/transform`  
**Backup commit:** `2ed2798` on `main` / root commit

## Preserved

- Next.js 14.2.8 app foundation
- `@imgly/background-removal` segmentation path (unchanged model config)
- Supabase auth providers + helpers
- AdSense publisher client `ca-pub-1609710199882100`
- Stripe routes kept temporarily until Dodo is verified (`lib/stripe.ts`, `app/api/*` Stripe handlers)

## Licence note (commercial launch)

- Repository LICENSE remains AGPL-3.0 (upstream RexanWONG).
- `@imgly/background-removal` is AGPL-3.0.
- Proprietary closed-source commercial launch is **not cleared** until licence obligations are resolved (AGPL compliance, IMG.LY commercial licence, and/or clean-room + permissive models).
- This transform proceeds with product/UI/billing work while keeping that risk explicit.

## Database

Additive migration only: `supabase/migrations/20261130_fayframe_billing.sql`  
Does not delete profiles or reset data. Apply manually in Supabase after review.

## Dodo Payments

Official adapter: `@dodopayments/nextjs`  
Env template: `.env.example`  
Checkout/portal/webhook routes under `app/api/billing/*`
