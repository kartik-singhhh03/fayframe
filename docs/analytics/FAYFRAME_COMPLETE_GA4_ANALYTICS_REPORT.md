# Fayframe Complete GA4 Analytics Report

**Property:** FrayFrame website  
**Measurement ID:** `G-DY9S0WD31Q`  
**Site:** https://fayframe.com  
**Implementation:** Consent-managed direct gtag (no GTM, no second tag)

---

## 1. Existing analytics inventory (Phase 1 audit)

### Architecture (preserved)

| Piece | Role |
|---|---|
| `ConsentModeBootstrap` | Synchronous Consent Mode **default** (all denied) before interactive |
| `AnalyticsShell` | Wraps consent provider + banner + `GaRoot` |
| `GaRoot` | Loads `gtag.js` **only after** analytics consent; `send_page_view: false`; SPA `page_view` via `trackPageView` |
| `lib/analytics/track.ts` | `track()` / `trackPageView()` — consent gate + PII scrub |
| `lib/analytics/events.ts` | Central typed taxonomy |
| `lib/analytics/config.ts` | Measurement ID, path exclusions, UTM path sanitization |

### Consent controls affecting collection

- Before decide / analytics denied: **no** gtag load, **no** analytics events, advertising storage remains denied unless separately granted.
- After analytics granted: GA loads; page views + product events fire.
- Withdrawal: consent update to denied; SPA tracking stops; consent is not silently restored.
- Advertising (`ad_storage`, `ad_user_data`, `ad_personalization`) is **not** auto-granted for geo reporting.

### Path exclusions (never tracked)

`/api/*`, `/admin/*`, `/auth*`, `*callback*`, `/go/*`

### Events that existed before this expansion (call sites verified)

| Event string | Call sites (instrumented) | Notes |
|---|---|---|
| `page_view` | `GaRoot` → `trackPageView` | Manual SPA; Enhanced Measurement auto also possible after consent |
| `editor_open` | `/studio` | Spec alias: `editor_opened` |
| `remove_bg_open` | Remove BG workspace | Spec alias: `editor_opened` + `tool=remove_background` |
| `image_upload_started` / `_completed` / `_failed` | Studio (+ sheet) | Completed/failed on process |
| `generation_started` / `_completed` / `_failed` | Studio segmentation | Spec aliases: `subject_detection_*` |
| `background_removal_*` | Remove BG | Spec aliases: `subject_detection_*` |
| `font_selected` | Font picker | |
| `export_started` / `_completed` / `_failed` | Export modal | |
| `download_completed` | Remove BG export | |
| `login` / `logout` | Authenticate / account | method=`google` only |
| `begin_checkout` / `view_item` | Pricing, pay dialog | |
| `campaign_*` | Promo banner / advertise pay | |
| `sponsor_application_*` | Advertise form | |
| `demo_gallery_*` | Homepage demos | |

### Naming continuity

Production event **strings were not renamed**. Spec names like `editor_opened` / `subject_detection_completed` map to existing `editor_open` / `generation_completed` (and Remove BG `background_removal_*`). Documented here to avoid dual-firing inflation.

### SPA page views

`GaRoot` sets `send_page_view: false` and sends `page_view` on first load + pathname/search changes after consent. Deduped via `lastPathRef`.

### Production evidence note (screenshots, Phase 11)

Observed GA4 UI (Dec 2026):

- **Realtime:** 1 active user in last 30 minutes; 0 in last 5; geography pin present.
- **Reports snapshot / traffic overview (Nov 7–Dec 4):** 0 active users, 0 events, “No data available” for country/city.

**Interpretation (no fabricated fixes):** Realtime proves *some* consented hits reach the property. Empty 28-day cards usually mean (a) collection only recently enabled / consented traffic sparse, (b) reporting lag vs Realtime, (c) property timezone / range edge, and/or (d) filters — **not** that code can invent historical rows. Standard reports ≠ Realtime processing interval.

Code existence ≠ Google receipt. Tag Assistant / DebugView / network `collect` after deploy remain the production proof path.

---

## 2. New / extended event taxonomy

Central file: `lib/analytics/events.ts`.

### Product — Text Behind Image (`tool_name=text_behind_image`)

| Event | When |
|---|---|
| `editor_open` | Studio mount |
| `image_upload_started` | Upload / gallery / camera |
| `image_upload_completed` / `_failed` | After validation / process |
| `generation_started` / `_completed` / `_failed` | Subject detection |
| `text_layer_added` | Add text layer |
| `style_preset_selected` | Style preset apply |
| `font_selected` | Font change |
| `mask_refinement_opened` / `_completed` | Mask editor |
| `export_started` / `_completed` / `_failed` | Export modal |

### Product — Remove Background (`tool_name=remove_background`)

| Event | When |
|---|---|
| `remove_bg_open` | Workspace open |
| `image_upload_*` | Upload / gallery / camera |
| `background_removal_*` | Segmentation |
| `mask_refinement_*` | Mask editor |
| `background_changed` | Preview background preset |
| `download_completed` | Successful export/download |

### Auth

| Event | When |
|---|---|
| `login` | Google OAuth intent (no PII) |
| `sign_up` | Taxonomy reserved; fire only when first-time can be known safely |
| `auth_prompt_shown` | Sign-in CTA surfaces |
| `auth_resume_started` | Resume sheet open |
| `auth_resume_completed` | Studio `?restored=1` with signed-in user |
| `auth_resume_failed` | OAuth error |
| `logout` | Sign out |

### Pricing

| Event | When |
|---|---|
| `pricing_viewed` | Pricing page |
| `plan_selected` | Plan CTA |
| `begin_checkout` | Checkout URL initiation |
| `checkout_blocked` | Unavailable / not signed in / API block |
| `view_item` | Pay dialog open |

**Purchase:** Not emitted from client clicks. Webhook is source of truth for paid status. No Measurement Protocol / API secret added.

### Sponsors / advertise / promo

| Event | When |
|---|---|
| `sponsor_section_view` | Showcase ≥25% visible |
| `sponsor_card_click` / `house_promotion_clicked` | Card click |
| `advertise_cta_click` | Homepage advertise CTAs |
| `advertise_page_viewed` | Advertise client mount |
| `advertise_form_started` / `_submitted` | Form submit flow |
| `sponsor_application_*` | Existing form events (kept) |
| `generate_lead` | After successful sponsor application only |
| `promo_banner_viewed` / `_clicked` | Aliases alongside `campaign_*` |

---

## 3. Standard dimensions (Phases 2–4)

Available through normal GA4 collection after consent — **no custom IP/GPS/fingerprinting**:

- Geography: Country, City, Region, Language  
- Users: Active / New / Returning; Realtime 30m / 5m  
- Tech: Device category, browser, OS, platform, screen resolution  
- Acquisition: Session & first-user source/medium/campaign, default channel group, landing page, referral  

UTM guide: `docs/analytics/FAYFRAME_UTM_TRACKING_GUIDE.md`

---

## 4. Custom parameters & definitions (Phase 7)

See `docs/analytics/FAYFRAME_GA4_CUSTOM_DEFINITIONS.md`.

Prioritize registering: `tool_name`, `file_source`, `file_type`, `export_format`, `export_preset`, `plan`, `placement`, `campaign_id`, `font_family`, `block_reason`.

---

## 5. Funnels (Phase 6)

Build as GA4 **Explorations → Funnel exploration** (admin UI). Suggested steps:

**A — Text Behind Image:** `/` or `/studio` → `editor_open` → `image_upload_completed` → `generation_completed` → `text_layer_added` or `font_selected` → `export_started` → `export_completed`

**B — Remove Background:** `/remove-background` → `remove_bg_open` → `image_upload_completed` → `background_removal_completed` → `mask_refinement_completed` (optional) → `download_completed`

**C — Free → Pro:** `pricing_viewed` → `plan_selected` → `auth_prompt_shown` / `login` → `begin_checkout` → verified purchase (server only)

**D — Advertising:** `sponsor_section_view` → `advertise_cta_click` → `advertise_page_viewed` → `advertise_form_started` → `advertise_form_submitted` / `generate_lead`

Allow open funnel / retries; do not double-count conversions by dual-firing renamed aliases.

---

## 6. Key events (Phase 8)

Recommend marking: `generate_lead`, carefully scoped `sign_up`, and `purchase` **only** if verified server-side sending exists.

Do **not** mark `editor_open`, upload starts, or banner views as key events.

---

## 7. Consent & privacy (Phase 9)

- Consent-first preserved.  
- Scrubber blocks email/phone/token/image/text/GPS-like keys and `@` strings / overlong values.  
- Path sanitizer keeps UTM allowlist only.  
- No Google Signals / Ads personalization enabled by this work.  
- No AdSense enablement.  
- Policies should describe analytics cookies only after consent — avoid unsupported legal claims in code comments or marketing copy.

---

## 8. Report configuration (Phase 10)

Native reports expected: Realtime, User attributes, Demographic details, Tech overview/details, Traffic/User acquisition, Pages and screens, Events, Key events, Engagement overview.

If missing from left nav: **Library → Edit collection → add report → Publish**.

Recommended workspace groupings: Audience / Acquisition / Technology / Engagement / Product / Revenue / Conversion.

**Application code does not create GA4 UI reports** — admins must configure Library, custom definitions, and key events.

---

## 9. Data quality (Phase 11)

| Metric | Meaning |
|---|---|
| Active users | Users with engaged activity in range |
| New users | First-time users |
| Sessions | Session count |
| Event count | Total events |
| Views | page_view / screen views |

Realtime can show activity while standard reports still show zeros during processing lag or when the selected range precedes meaningful consented traffic. Do not fabricate users or purchases to fill cards.

---

## 10. BigQuery assessment (Phase 12) — not enabled

| Topic | Assessment |
|---|---|
| Benefits | Raw event export, SQL funnels, joins, longer retention |
| Costs | GCP billing; export itself free tier limited; query/storage billed |
| Setup | Link GA4 ↔ BigQuery project; daily/streaming export |
| Privacy | Rawer event tables — still must exclude PII at collection |
| Necessity now | **Not required** at current traffic; prioritize native GA4 + custom definitions |

Do not attach billing credentials without explicit approval.

---

## 11. Tests & validation (Phase 13)

Automated (local):

- `node scripts/test-analytics-consent.mjs` — consent defaults, path sanitize, no GTM, GA env, taxonomy presence  
- `npm run typecheck` / `lint` / `test` / `build`

Manual after production deploy:

1. Consent denied → no `gtag/js` / no collect  
2. Consent accepted → page_view in DebugView  
3. Withdraw → further events stop  
4. SPA navigate studio ↔ remove-bg → page_view  
5. Upload / export / pricing / advertise paths  
6. Network payload inspection: no PII, no image bytes  
7. Advertising consent remains denied unless chosen  
8. No client `purchase` on checkout click  

A mocked `gtag` call is **not** proof Google received the hit.

---

## 12. Remaining manual configuration

1. Register custom definitions (see companion doc).  
2. Mark key events carefully.  
3. Add missing Library reports if needed.  
4. Confirm property timezone.  
5. Review internal traffic filters (do not exclude all real visits).  
6. Optional: DebugView device linking for staging.  
7. Deploy with `NEXT_PUBLIC_GA_ENABLED=true` and `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DY9S0WD31Q`.

---

## 13. Production deployment requirements

- Preserve billing gates / Dodo config (unchanged).  
- No new Google tags / GTM / AdSense.  
- No unnecessary secrets / Measurement Protocol.  
- After deploy: consent + Realtime + DebugView verification on https://fayframe.com.

---

## 14. Spec name ↔ production event map

| Spec name | Production event |
|---|---|
| `editor_opened` | `editor_open` / `remove_bg_open` |
| `subject_detection_*` | `generation_*` or `background_removal_*` |
| `image_upload_succeeded` | `image_upload_completed` |
| `sponsor_section_viewed` | `sponsor_section_view` |
| `sponsor_card_clicked` | `sponsor_card_click` |

Do not dual-fire both names.
