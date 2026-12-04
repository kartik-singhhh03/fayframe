# Supabase setup

## Project

1. Create a Supabase project.
2. Apply migration: `supabase/migrations/20261130_fayframe_billing.sql`
3. Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

## Auth — Google

1. Enable Google provider in Supabase Auth.
2. Configure Google Cloud OAuth client (see `GOOGLE_OAUTH_SETUP.md`).
3. Add redirect URLs for local + production site origins.
4. Confirm `/studio` works after login; guests can still edit without login.

## Profiles

- Existing `profiles` rows must not be wiped.
- Billing columns are additive (Dodo IDs, subscription status, periods).
- Entitlement writes use the **service role** from webhooks only.

## RLS

Confirm policies: users read/update own profile; `billing_events` not client-writable.
