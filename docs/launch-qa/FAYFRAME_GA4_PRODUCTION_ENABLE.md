# GA4 not firing on fayframe.com — root cause & fix

**Date:** 2026-12-05  
**Symptom:** GA4 Realtime shows 0 active users.

## Root cause (verified on production)

Live site check on `https://fayframe.com`:

- No `googletagmanager.com/gtag/js` script
- No privacy consent banner
- `localStorage.ff_consent_v1` unset
- Measurement ID not present in page HTML

That means `canLoadGa()` is **false** in the Production build:

```ts
NEXT_PUBLIC_GA_ENABLED === "true" && valid NEXT_PUBLIC_GA_MEASUREMENT_ID
```

The app correctly refuses to load GA until both the kill-switch and measurement ID are baked into the client bundle. Consent then gates the actual gtag load.

This was already noted as pending in `FAYFRAME_GA4_IMPLEMENTATION_REPORT.md`.

## Fix (Production)

In Vercel → Fayframe → Settings → Environment Variables (Production + Preview):

```
NEXT_PUBLIC_GA_ENABLED=true
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DY9S0WD31Q
```

Then **Redeploy** Production (required for `NEXT_PUBLIC_*`).

After deploy:

1. Open `https://fayframe.com` in a fresh session / private window.
2. Accept analytics on the cookie banner.
3. Confirm Realtime / DebugView shows activity.
4. `/api/health` → `checks.gaConfigured: true` (after this health field ships).

## Local

`.env.local` now includes the same keys. Restart `next dev` so the banner appears.

## Safety

- Still consent-gated (no cookieless hits before Accept).
- AdSense stays separately disabled.
- Measurement ID is public by design; not a secret.
