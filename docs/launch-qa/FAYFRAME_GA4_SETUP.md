# Fayframe — GA4 property setup guide

**Measurement ID (web stream):** `G-DY9S0WD31Q`  
**App env keys:** `NEXT_PUBLIC_GA_ENABLED`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`  
**AdSense:** keep `NEXT_PUBLIC_ADSENSE_ENABLED=false` and `NEXT_PUBLIC_ADSENSE_CMP_READY=false`

This guide is operational configuration. It does **not** replace legal review.

## 1. GA4 property and web data stream

1. Google Analytics → Admin → create or select the Fayframe property.
2. Data streams → Web → confirm stream URL is `https://fayframe.com`.
3. Copy Measurement ID (`G-…`).

## 2. Verify measurement ID

Confirm Admin shows **`G-DY9S0WD31Q`** for the Fayframe web stream.  
Vercel / `.env` must match exactly.

## 3. Vercel configuration

Set as **Config** (not Secret) for **Production** and **Preview**:

```
NEXT_PUBLIC_GA_ENABLED=true
NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DY9S0WD31Q
```

Development: leave `NEXT_PUBLIC_GA_ENABLED=false` or use a separate Debug/dev stream so Production metrics stay clean.

Redeploy after changing `NEXT_PUBLIC_*` values.

If the Vercel CLI is not authenticated on the deploying machine, set these in the Vercel Dashboard → Project → Settings → Environment Variables (Production + Preview, Config type), then redeploy.

## 4. GA4 API secret (optional — purchase MP only)

Only if server-side verified `purchase` events are enabled later:

1. Admin → Data streams → Fayframe Web → Measurement Protocol API secrets.
2. Create a secret.
3. Store as Vercel **Secret**: `GA4_API_SECRET` (server-only).
4. Never use `NEXT_PUBLIC_` for this value.
5. Do not invent or commit the secret.

Until consent can be tied to a verified webhook payment, **do not** send purchase events.

## 5. Data retention

Admin → Data Settings → Data retention.

Recommend **14 months** if yearly SaaS funnel analysis is needed; otherwise choose the shortest period that still supports product decisions.

## 6. Property access permissions

Use least privilege (Viewer / Analyst / Marketer as needed).  
Avoid sharing account-owner access unnecessarily.

## 7. Data-sharing settings

Review Google products & services sharing toggles. Prefer minimal sharing unless a specific product need is documented.

## 8. Google Signals / advertising personalization

Keep **disabled** for initial analytics until a separate privacy assessment and advertising consent (plus AdSense CMP where required) justify enabling them.

App Consent Mode defaults:

- `analytics_storage` denied until analytics accepted
- `ad_storage`, `ad_user_data`, `ad_personalization` denied unless advertising category accepted
- AdSense script remains separately gated off

## 9. DebugView

1. Enable GA DebugView (or use Tag Assistant).
2. Accept analytics on a Preview deploy.
3. Confirm events appear without PII.

## 10. Realtime

Use Realtime after accepting consent on Preview/Production.  
Rejecting optional consent must show no GA hits from that browser.

## 11. Event reports

Confirm taxonomy events (see implementation report): `editor_open`, `begin_checkout`, etc.

## 12. Key events

Suggested key events (configure in Admin after real traffic):

- `begin_checkout` (session creation accepted — not redirect alone)
- `sign_up` / `login` (method only)
- Future: server `purchase` only after verified Live webhook + consent linkage

Do **not** mark client billing success redirects as purchases.

## 13. Privacy Policy and Cookie preferences

- Privacy Policy updated for GA4 + consent banner.
- Footer → **Cookie preferences** reopens the panel.
- Legal review still required for jurisdiction-specific claims.

## 14. Tag Assistant verification

1. Open Tag Assistant on `https://fayframe.com`.
2. Before consent: no GA4 tag / no analytics cookies.
3. Accept analytics: single gtag load, Consent Mode update, page_view.
4. Reject / withdraw: no further analytics hits.
5. Confirm no duplicate GA tags alongside unintended GTM containers.
