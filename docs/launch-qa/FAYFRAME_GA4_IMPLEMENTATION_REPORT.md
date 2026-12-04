# Fayframe — GA4 + consent implementation report

**Date:** 5 December 2026  
**Measurement ID:** `G-DY9S0WD31Q`  
**Companion:** `FAYFRAME_GA4_SETUP.md`, `FAYFRAME_PRO_CHECKOUT_MODAL_FIX.md`

## Checkout root cause (Part A)

Production `/api/health` correctly reported `proCheckoutAvailable: false` with live gates false. Studio PayDialog ignored that signal and allowed Upgrade → Axios 403 toast. Fixed via shared health hook + sanitized client errors. Server gates unchanged; Live checkout not enabled.

## Consent architecture

- **Basic Consent Mode:** defaults denied for `analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`.
- **No GA before choice:** `GaRoot` does not load `gtag/js` until `consent.decided && consent.analytics`.
- **Persistence:** `localStorage` key `ff_consent_v1` stores categories, `version`, `updatedAt`, `decided` (no email / Google identity).
- **Re-prompt:** `CONSENT_VERSION` bump resets to undecided.
- **UI:** banner (Accept all / Reject optional / Customize) + footer Cookie preferences.
- **Accept all:** analytics + advertising category flags; AdSense remains separately disabled.
- **Analytics-only customize:** advertising signals stay denied.

## GA integration

| Piece | Location |
| --- | --- |
| Config | `lib/analytics/config.ts` |
| Consent record | `lib/analytics/consent.ts` |
| Typed track helpers | `lib/analytics/track.ts`, `events.ts` |
| Provider / banner / shell | `components/analytics/*` |
| Root mount | `app/layout.tsx` → `AnalyticsShell` |

Excluded paths: `/api`, `/admin`, `/auth`, `*callback*`, `/go/*`.  
Page paths sanitize to UTM allowlist only. `send_page_view: false` + manual `page_view` to avoid duplicates.

## Event taxonomy (consent-gated)

Acquisition: `page_view`, `landing_page_view`, `navigation_click`, `external_link_click`  
Auth: `login`, `logout`, `sign_up` (method only)  
Text Behind: `editor_open`, upload/generation/export start/complete/fail, font/template/style  
Remove BG: `remove_bg_open`, upload, removal, download  
Pricing: `view_item`, `select_item`, `begin_checkout`  
Campaigns / sponsors: impression/click/dismiss/checkout_started; application started/submitted  

Wired in Studio, export modal, remove-bg, PayDialog, pricing, promo banner, advertise client/pay, authenticate, account logout.

## Purchase tracking limitations

- **Not implemented:** Measurement Protocol `purchase` (requires `GA4_API_SECRET`, verified Live webhook, and prior analytics consent association).
- Client billing success redirects **must not** fire `purchase`.
- Test Mode transactions excluded by design when MP is added later.

## PII safeguards

- Scrubber blocks email/phone/name/token/url/filename keys and `@` values.
- No uploaded images, canvas contents, or raw design text.
- No GA `user_id` = account id.
- Auth callback / admin paths excluded.

## Consent verification checklist

| # | Check | Expected |
| --- | --- | --- |
| 1 | New visitor | Banner shown when GA enabled |
| 2 | Before choice | No `gtag/js` network |
| 3 | Reject optional | No GA load |
| 4 | Accept analytics | GA loads; ads denied if advertising unchecked |
| 5 | Customize save | Categories persisted |
| 6 | Navigation | One page_view per route |
| 7 | Reload | Preference restored |
| 8 | Withdraw | Future hits stop |
| 9 | Version bump | Re-prompt |
| 10 | Admin routes | No GA |
| 11 | Free tools | Work with analytics rejected |

## Performance

GA script loads only after analytics consent (`afterInteractive`). No cookieless pings before choice (Basic mode).

## Remaining legal / CMP blockers

- Banner is a conservative global opt-in baseline — **not** a certified IAB TCF CMP.
- AdSense stays off until separate CMP readiness + publisher approval.
- Privacy Policy updated; entity/address/retention legal claims not invented — counsel review still required for GDPR/ePrivacy, UK PECR, India DPDP, US state laws, LGPD, etc.
- Production GA Realtime / DebugView confirmation requires Vercel env set + redeploy + human Tag Assistant pass.

## AdSense separation

Preserved: `NEXT_PUBLIC_ADSENSE_ENABLED=false`, `NEXT_PUBLIC_ADSENSE_CMP_READY=false`.  
GA consent ≠ AdSense approval.

## Final verdict (technical)

| Item | Status |
| --- | --- |
| Checkout UI fixed | Implemented (health-gated CTAs) |
| Server payment gate verified | Production health false; API still 403 |
| GA instrumentation implemented | Yes (consent-gated) |
| Consent compliance implementation | Code-complete Basic Mode baseline |
| GA production events verified | Pending Vercel `NEXT_PUBLIC_GA_*` + redeploy + DebugView |
| Remaining legal/CMP blockers | Yes — counsel + AdSense CMP |
