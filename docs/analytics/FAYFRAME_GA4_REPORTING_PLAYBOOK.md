# Fayframe GA4 Reporting Playbook

**Property:** FrayFrame website  
**Measurement ID:** `G-DY9S0WD31Q`  
**Site:** https://fayframe.com  

This playbook separates **application code** (already in the repo) from **GA4 Admin / Editor** actions that require a signed-in Google Analytics administrator. Cursor cannot edit the GA4 property UI without that access.

---

## 0. Prerequisites

1. Analytics consent accepted by the visitor (Consent Mode; ads signals stay denied).
2. Production env: `NEXT_PUBLIC_GA_ENABLED=true`, `NEXT_PUBLIC_GA_MEASUREMENT_ID=G-DY9S0WD31Q`.
3. GA4 role: **Viewer** for reading reports; **Editor** or **Administrator** for custom definitions, key events, retention, Library collections.
4. Prefer **DebugView** / Tag Assistant for live verification; standard reports lag (often 24–48 hours).

---

## 1. Demographic details (Country / City / Region / Language)

### What the app already does

- After analytics consent, standard GA4 collection includes coarse geo and language.
- Fayframe does **not** collect IP for its own storage, GPS, or device fingerprints.
- **Do not** enable Google Signals solely for Country/City.

### Admin steps

1. Open GA4 → **Reports**.
2. If **User attributes** / **Demographic details** are missing from the left nav:
   - **Library** → **Collections** → edit the Reports collection → **Add** → search *Demographic details* / *User attributes* → **Save** → **Publish**.
3. Open **Reports → User → Demographic details** (or **User attributes overview**).
4. Set date range (e.g. Last 28 days).
5. Break down by **Country**, then **City**, **Region**, **Language**.
6. Add metrics: Active users, New users, Sessions, Views, Engaged sessions, Engagement rate, Average engagement time, Event count.

### Realtime

**Reports → Realtime overview** shows active users (30 min / 5 min) and a coarse map when consented traffic exists.

---

## 2. Engagement reports

### Prefer Enhanced Measurement (do not duplicate in code)

In **Admin → Data collection → Enhanced measurement**, keep enabled as appropriate:

| Toggle | Recommendation |
|---|---|
| Page views | On (Fayframe also sends manual SPA `page_view` with `send_page_view: false`) |
| Page changes based on browser history events | **Off** if using Fayframe’s manual SPA page_view (avoids duplicate History Change hits) |
| Scrolls | On (standard scroll %); do not invent custom scroll spam |
| Outbound clicks | Optional |
| Site search | Off unless a site search product exists |
| Form interactions | Optional; Fayframe sponsor form uses custom events |
| Video engagement | Off unless needed |
| File downloads | Optional |

### Reports to open

- **Engagement → Overview**
- **Engagement → Pages and screens**
- **Engagement → Events**
- **Engagement → Landing page** (or Explorations)

Metrics: Views, Sessions, Active users, New / Returning users, Engaged sessions, Engagement rate, Average engagement time, Views per user, Event count.

---

## 3. Lifetime date ranges

1. Any report → date picker → **Custom**.
2. Start: earliest date with collection for this property (or property creation / first consented hit).
3. End: **Today**.
4. Read **Views**, **Active users**, **New users**, **Sessions**, **Engaged sessions**, **Event count**.

### Limitations

- GA4 does **not** invent history before the tag collected consented hits.
- Empty ranges before enablement are expected — do not backfill.
- **Data retention** (Admin → Data Settings → Data retention) defaults often to 2 or 14 months for event-level data; aggregated reports may still show longer windows depending on Google’s product behavior — set retention consciously.
- Compare Realtime vs standard reports carefully (different processing).

### Distinguish lifetime KPIs

| KPI | Where |
|---|---|
| Lifetime views | Engagement / Pages — Views with max date range |
| Lifetime active users | Reports snapshot / User acquisition — Active users |
| Lifetime new users | New users |
| Lifetime sessions | Sessions |
| Lifetime engaged sessions | Engaged sessions |
| Total event count | Events — Event count |

---

## 4. Acquisition reports

1. **Reports → Acquisition → Traffic acquisition** (session source/medium, default channel group, campaign).
2. **Reports → Acquisition → User acquisition** (first-user source/medium).
3. Landing page report or Exploration with **Landing page + query string** (Fayframe sanitizes page_path to UTM allowlist only).

UTM conventions: `docs/analytics/FAYFRAME_UTM_TRACKING_GUIDE.md`.

---

## 5. Technology reports

1. **Reports → Tech → Tech overview** / **Tech details**.
2. Dimensions: Device category, OS, Browser, Browser version, Screen resolution, Platform.
3. Compare mobile vs desktop for Studio and Remove Background (filter by page path `/studio`, `/remove-background` or event param `tool_name` after custom definitions).

---

## 6. Custom dimensions

Exact inventory and Admin steps: `docs/analytics/FAYFRAME_GA4_CUSTOM_DEFINITIONS.md`.

Priority event-scoped params: `tool_name`, `file_source`, `file_type`, `export_format`, `export_preset`, `plan`, `placement`, `campaign_id`, `font_family`, `block_reason`.

Custom definitions apply to **future** hits only.

---

## 7. Key events (conversions)

**Admin → Data display → Events** → mark as key events only:

| Event | Mark? |
|---|---|
| `generate_lead` | Yes — sponsor form submitted |
| `sign_up` | Yes only when reliably first-time |
| `purchase` | Yes **only** if verified server-side purchase is ever sent |
| `begin_checkout` | Optional funnel step — not revenue |
| `export_completed` | Product KPI — usually not a business key event |
| `editor_open` / upload starts | **No** |

Never treat checkout clicks as purchases.

---

## 8. Conversion funnels (Explorations)

**Explore → Funnel exploration** (open funnel; allow re-entry).

### Funnel A — Text Behind Image

1. `page_view` path `/` or `/studio`  
2. `editor_open` (`tool_name=text_behind_image`)  
3. `image_upload_completed`  
4. `generation_completed`  
5. `export_started`  
6. `export_completed`

### Funnel B — Remove Background

1. Path `/remove-background` or `remove_bg_open`  
2. `image_upload_completed`  
3. `background_removal_completed`  
4. `mask_refinement_completed` (optional step)  
5. `export_started`  
6. `export_completed`

### Funnel C — Free → Pro

1. `pricing_viewed`  
2. `plan_selected`  
3. `auth_prompt_shown` / `login`  
4. `begin_checkout`  
5. Verified `purchase` (webhook only — not client click)

### Funnel D — Advertising

1. `sponsor_section_view`  
2. `advertise_cta_click`  
3. `advertise_page_viewed`  
4. `advertise_form_started`  
5. `advertise_form_submitted` / `generate_lead`

---

## 9. Looker Studio (optional)

1. [Looker Studio](https://lookerstudio.google.com) → Create → Data source → **Google Analytics** → select FrayFrame website.
2. Build pages: Audience (Country/City), Engagement (Views/Sessions), Acquisition, Tech, Product (Events filtered by `tool_name`), Leads (`generate_lead`).
3. Use the **direct GA4 connector** — no extra API secret or warehouse required for standard dashboards.
4. Respect the same privacy boundaries: no PII fields; consented analytics only.

BigQuery export remains optional and is **not** required for these views (`FAYFRAME_COMPLETE_GA4_ANALYTICS_REPORT.md` Phase 12).

---

## 10. Data retention & quality checklist

- [ ] Property timezone set intentionally  
- [ ] Internal traffic filters reviewed (do not exclude all real users)  
- [ ] Enhanced Measurement history page changes aligned with SPA strategy  
- [ ] Custom definitions registered  
- [ ] Key events marked carefully  
- [ ] Consent v2 deployed (analytics grant ≠ advertising grant)  
- [ ] DebugView confirms product events after consent  

---

## 11. Code vs Admin responsibility

| Capability | Owner |
|---|---|
| Consent Mode, gtag load, `track()`, product events | Application code |
| UTM on marketing links | Marketing / content |
| Library report collections, custom dimensions, key events, retention, Enhanced Measurement toggles, Looker Studio | GA4 Admin/Editor |
| Verified purchase event | Payment webhook architecture (not invent client-side) |
