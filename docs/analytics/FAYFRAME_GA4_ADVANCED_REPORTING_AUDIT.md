# Fayframe GA4 Advanced Reporting Audit

**Date:** 2026-12-05  
**Site:** https://fayframe.com  
**Measurement ID:** `G-DY9S0WD31Q`  
**Code baseline:** Product taxonomy `107b0ef` + local consent correction (v2; advertising hard-denied) pending deploy  

**Rule of evidence:** Code instrumentation ≠ network delivery ≠ GA4 processing ≠ standard report rows. Each layer is documented separately below. No fabricated traffic, purchases, or historical backfill.

---

## 1. Existing capabilities

### Application architecture (direct gtag only)

| Layer | Status |
|---|---|
| Consent Mode default (all denied) | ✅ Sync bootstrap |
| Analytics load only after analytics consent | ✅ `GaRoot` |
| Advertising signals auto-grant | ❌ Blocked (`ADVERTISING_CONSENT_ENABLED=false`, consent v2) — **deploy required** |
| Typed taxonomy `lib/analytics/events.ts` | ✅ |
| PII scrubber `track()` | ✅ |
| SPA `page_view` (`send_page_view: false`) | ✅ |
| Second GA tag / GTM install | ❌ Not in source; production HTML has no `GTM-` snippet |
| Purchase from client click | ❌ Not implemented (correct) |

### Standard GA4 dimensions (no custom geo code)

Available after consented collection via Google’s processing:

- Geography: Country, City, Region, Language  
- Engagement: Views, Sessions, Active/New/Returning users, Engaged sessions, Engagement rate, Average engagement time, Event count  
- Acquisition: Session & first-user source/medium/campaign, default channel group, landing page  
- Technology: Device category, OS, Browser, Screen resolution, Platform  

Google Signals is **not** required for Country/City and must **not** be enabled merely for geo.

### Product events implemented in code (call sites)

| Area | Events (production names) | Instrumented |
|---|---|---|
| Text Behind | `editor_open`, `image_upload_*`, `generation_*`, `text_layer_added`, `style_preset_selected`, `font_selected`, `mask_refinement_*`, `export_*` | ✅ |
| Remove BG | `remove_bg_open`, `image_upload_*`, `background_removal_*`, `mask_refinement_*`, `background_changed`, `export_*` | ✅ (export_* completed this pass; `download_completed` historical) |
| Auth | `login`, `logout`, `auth_prompt_shown`, `auth_resume_*` | ✅ (`sign_up` reserved; not dual-fired on every OAuth click) |
| Pricing | `pricing_viewed`, `plan_selected`, `view_item`, `begin_checkout`, `checkout_blocked` | ✅ |
| Sponsors | `sponsor_section_view`, `sponsor_card_click`, `house_promotion_clicked`, `advertise_*`, `generate_lead` | ✅ |
| Promo | `campaign_*`, `promo_banner_*` | ✅ |
| Demos | `demo_gallery_*` | ✅ |

Spec aliases (`editor_opened` → `editor_open`, `subject_detection_*` → `generation_*` / `background_removal_*`) are documented; **do not dual-fire**.

---

## 2. Four-layer event status (critical distinction)

| Layer | Meaning | Fayframe status |
|---|---|---|
| **A. Implemented in code** | `track(AnalyticsEvents.*)` exists | Broad product coverage (above) |
| **B. Sent to Google** | Browser issues `collect` / gtag after consent | Requires consent + `GA_ENABLED`; Tag Assistant Connected observed previously for `G-DY9S0WD31Q` |
| **C. Processed in GA4** | Property accepts hit; DebugView / Realtime | Realtime previously showed active users; empty 28-day cards when range/enablement sparse |
| **D. Visible in standard reports** | Aggregated UI after processing delay | Admin Library may need Demographic/Tech reports published; custom params need definitions |

**Do not** claim D from A alone. Mocked unit tests prove gating/taxonomy, not Google receipt.

---

## 3. Geographic reporting status

| Item | Status |
|---|---|
| Custom IP geolocation | Not implemented (correct) |
| GPS / fingerprinting | Not implemented (correct) |
| Standard Country/City/Region/Language | Available via GA4 after consented hits |
| Empty country cards in past screenshots | Data/range/processing — not missing app geo code |
| Google Signals for geo | **Do not enable** for this purpose |

Admin steps: `FAYFRAME_GA4_REPORTING_PLAYBOOK.md` §1.

---

## 4. Engagement & lifetime reporting

### Engagement (standard)

Verify in GA4 UI after consent traffic exists. Prefer Enhanced Measurement for scroll; Fayframe manual SPA page_view with history-based EM **off** to avoid duplicates (see production verification doc).

### Lifetime statistics

1. Pick any engagement/user report → Custom date range → earliest collection date → today.  
2. Read Views, Active users, New users, Sessions, Engaged sessions, Event count.  
3. **Limitations:** no history before consented collection; retention settings affect event-level detail; do not invent missing visits.

### Looker Studio

Direct GA4 connector is sufficient for lifetime + audience dashboards. No new API secret or warehouse required for standard stats. Optional BigQuery remains deferred.

---

## 5. Missing / incomplete reporting (honest gaps)

| Gap | Type | Action |
|---|---|---|
| Consent v2 + “Accept analytics” on production | Deploy | Production still showed “Accept all” copy (pre-fix); ship consent correction |
| Custom definitions not registered | Admin | Register prioritized params |
| Key events not marked | Admin | `generate_lead` (+ careful `sign_up` / verified `purchase`) |
| Funnel explorations not saved | Admin | Create Explorations per playbook |
| Library reports maybe unpublished | Admin | Add Demographic / Tech / Landing as needed |
| Enhanced Measurement history toggle | Admin | Align with SPA strategy |
| Verified `purchase` → GA4 | Architecture | Not sent from client; only if webhook/MP explicitly approved later |
| `sign_up` vs `login` distinction | Product | OAuth intent fires `login`; true first-time `sign_up` needs safe non-PII signal |
| Historical empty Nov–Dec range | Data | Expected if collection sparse; Realtime ≠ standard lag |
| Tag Assistant `GTM-MF6KQKNV` | Metadata | Not on-page; do not install GTM |

---

## 6. Conversion & business reporting

### Funnels (build in Explorations)

1. Homepage → Studio → Upload → Detection → Export  
2. Homepage → Remove BG → Upload → Processing → Export  
3. Pricing → Plan → Sign-in → Checkout → **Verified purchase only**  
4. Sponsor section → Advertise → Form → `generate_lead`

### Revenue rules

- `begin_checkout` = intent, not purchase.  
- `checkout_blocked` explains drop-off (`block_reason`).  
- Sponsor lead = successful form submit (`generate_lead`), not page view.  
- Never invent conversions.

---

## 7. Recommended reporting workspace

| Category | Reports / views |
|---|---|
| **AUDIENCE** | Country, City, Region, Language, Active / New users |
| **ENGAGEMENT** | Views, Sessions, Engaged sessions, Engagement rate, Avg engagement time, Returning users, Pages |
| **ACQUISITION** | Source, Medium, Campaign, Channel, Landing page |
| **TECHNOLOGY** | Device category, OS, Browser; mobile vs desktop on `/studio` & `/remove-background` |
| **PRODUCT** | Events by `tool_name`; upload / detection / export success ratios |
| **REVENUE** | Verified purchases (when real); plans via `plan` / `plan_key`; sponsor leads |

Detailed Admin steps: `FAYFRAME_GA4_REPORTING_PLAYBOOK.md`.

---

## 8. Privacy & consent review

### Current policy (target)

- Analytics requires explicit permission.  
- Accepting analytics must **not** grant `ad_storage` / `ad_user_data` / `ad_personalization`.  
- Reject / withdraw honored; no silent restore of ads.  
- No PII, image bytes, editor text, tokens, or payment details in payloads.

### Basic vs Advanced Consent Mode (evaluation — no automatic switch)

| | Basic | Advanced |
|---|---|---|
| Denied analytics | Hits largely blocked / not fully usable for modeling | Cookieless pings may be sent for modeling |
| Fit for Fayframe now | **Preferred default** while ads are off and traffic is early | Consider later with legal review if modeling under denial is required |
| Ads signals | Stay denied unless separate permission | Same separation required |

**Recommendation:** Keep **basic Consent Mode** (default denied; update on choice; load gtag only after analytics grant). Do not switch to Advanced automatically. Document privacy notice that analytics is optional and advertising Consent Mode is not enabled by analytics acceptance (privacy page updated locally).

Regional note: EEA/UK/CH personalized ads need certified CMP/TCF if ads ever ship — AdSense remains gated off.

---

## 9. Required manual GA4 setup

See playbook. Minimum Admin checklist:

1. Publish Demographic / Tech / Landing reports in Library if missing.  
2. Register custom dimensions.  
3. Mark key events carefully.  
4. Set retention + timezone.  
5. Align Enhanced Measurement history toggle.  
6. Build four funnel explorations.  
7. Optional Looker Studio GA4 connector.  
8. Deploy consent v2; re-verify Tag Assistant (ads remain Denied).

---

## 10. Tests & evidence

### Local (this pass)

| Check | Result |
|---|---|
| Typecheck | Run in QA step |
| Lint | Run in QA step |
| Full `npm test` | Run in QA step |
| Production build | Run in QA step |
| Consent regression / taxonomy | `scripts/test-analytics-consent.mjs` |
| Playwright consent | Previously 16/16 on consent suite (with v2) |

### Production Tag Assistant (prior evidence)

- Connected; Google tag found; Consent Default; page views observed.  
- **Issue:** advertising signals Granted under legacy Accept-all — fixed in uncommitted consent v2; **not production-verified until deploy**.  
- GTM ID in Tag Assistant without on-page container → metadata, not install.

### Product event delivery

Post-deploy DebugView checklist remains required for Studio / Remove BG / Pricing / Sponsors. Mocked gtag ≠ delivery.

---

## 11. Remaining blockers

1. **Deploy** consent v2 + Accept analytics UX so production matches policy.  
2. **GA4 Admin** custom definitions, key events, Library, EM history toggle, funnels.  
3. **Sparse historical data** cannot be fabricated for lifetime charts.  
4. **Purchase → GA4** only after verified payment architecture is explicitly approved.  
5. **Post-deploy Tag Assistant** proof that ads stay Denied after analytics accept.

---

## 12. Related docs

- `FAYFRAME_GA4_REPORTING_PLAYBOOK.md` — Admin how-to  
- `FAYFRAME_COMPLETE_GA4_ANALYTICS_REPORT.md` — taxonomy & inventory  
- `FAYFRAME_GA4_CUSTOM_DEFINITIONS.md` — parameter registration  
- `FAYFRAME_UTM_TRACKING_GUIDE.md` — campaign UTMs  
- `FAYFRAME_GA4_PRODUCTION_VERIFICATION.md` — consent correction evidence  

---

## 13. Naming map (spec → production)

| Spec | Production event |
|---|---|
| editor_opened | `editor_open` / `remove_bg_open` |
| subject_detection_* | `generation_*` or `background_removal_*` |
| image_upload_succeeded | `image_upload_completed` |
| export_* (Remove BG) | `export_*` (prefer over legacy `download_completed`) |
| sponsor_section_viewed | `sponsor_section_view` |
| advertise form submitted | `advertise_form_submitted` + `generate_lead` |
