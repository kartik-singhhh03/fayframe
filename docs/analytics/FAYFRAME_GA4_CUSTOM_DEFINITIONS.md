# Fayframe GA4 Custom Definitions Inventory

Register only parameters that are **not** already available as standard GA4 dimensions/metrics.

## Do not register (already standard)

| Need | Use instead |
|---|---|
| Country / city / region | User attributes → Country, City, Region |
| Language | Language |
| Device category / OS / browser | Tech details |
| Screen resolution | Screen resolution |
| Session source / medium / campaign | Traffic acquisition |
| First-user source / medium | User acquisition |
| Landing page | Landing page + query string (sanitized) |
| page_view / session_start / first_visit / user_engagement / scroll | Enhanced Measurement / automatic events |

## Recommended custom dimensions (event-scoped)

Register in **Admin → Data display → Custom definitions → Create custom dimensions**.

| Parameter name | Event(s) | Description | Example values | Scope | Required? |
|---|---|---|---|---|---|
| `tool_name` | editor/product events | Which Fayframe tool fired the event | `text_behind_image`, `remove_background`, `pricing`, `advertise` | Event | **Yes** |
| `file_source` | `image_upload_*` | How the image was chosen | `gallery`, `camera`, `drag_drop`, `sample`, `unknown` | Event | **Yes** |
| `file_type` | `image_upload_*` | Image type bucket | `jpeg`, `png`, `webp`, `other` | Event | Yes |
| `file_size_bucket` | `image_upload_*` | Size bucket (not exact bytes) | `lt_500kb`, `500kb_2mb`, `2mb_8mb`, `8mb_25mb`, `gte_25mb` | Event | Optional |
| `export_format` | `export_*`, `download_completed` | Export mime category | `png`, `jpeg`, `webp`, `pdf` | Event | **Yes** |
| `export_preset` | `export_*` | Size preset category | `square`, `portrait`, `landscape`, `original`, `custom` | Event | **Yes** |
| `font_family` | `font_selected` | Supported font id only | controlled font keys | Event | Yes |
| `style_preset` | `style_preset_selected` | Text-behind preset id | controlled preset ids | Event | Optional |
| `plan` | pricing / checkout | Billing interval label | `monthly`, `yearly` | Event | **Yes** |
| `plan_key` | pricing / checkout | Internal plan key | `pro_monthly`, `pro_yearly` | Event | Optional |
| `billing_currency` | pricing / checkout | Display currency bucket | `INR`, `USD` | Event | Yes |
| `block_reason` | `checkout_blocked` | Why checkout stopped | `unavailable`, `not_signed_in`, `quota`, `validation`, `payments_disabled`, `other` | Event | **Yes** |
| `checkout_result` | checkout events | Outcome class | `initiated`, `blocked` | Event | Yes |
| `placement` | sponsors / promo / auth | UI surface | `homepage_sponsors`, `promo_banner`, `studio_fab`, `pricing_checkout` | Event | **Yes** |
| `campaign_id` | promo events | Truncated campaign id (≤36) | UUID prefix | Event | Yes |
| `background_preset` | `background_changed` | Remove-BG preview bg | `checker`, `white`, `black`, `custom` | Event | Optional |
| `slot_number` | sponsor events | Showcase slot 1–12 | `1`…`12` | Event | Optional |
| `method` | auth events | Auth provider | `google` | Event | Yes |
| `lead_type` | `generate_lead` | Lead class | `sponsor_application` | Event | Yes |

## Manual Admin steps

1. Open GA4 property **FrayFrame website** (`G-DY9S0WD31Q`).
2. Go to **Admin** → **Data display** → **Custom definitions**.
3. Click **Create custom dimensions**.
4. For each prioritized row above:
   - Dimension name: human-readable (e.g. `Tool name`).
   - Scope: **Event**.
   - Event parameter: exact snake_case name (e.g. `tool_name`).
5. Save. New definitions apply to **future** hits only (not retroactive).
6. Wait for data; verify under **Reports → Engagement → Events** by inspecting event parameters, or build an exploration.

## Key events (conversions) — manual checklist

In **Admin → Data display → Events** (or Key events):

| Event | Mark as key event? | Why |
|---|---|---|
| `sign_up` | Yes (when reliably first-time) | Account creation outcome |
| `generate_lead` | Yes | Verified sponsor enquiry submit |
| `purchase` | Yes **only if** server-verified purchase is ever sent | Real revenue |
| `begin_checkout` | Optional | Funnel step, not revenue |
| `export_completed` | Optional product KPI — usually **not** a business conversion | Product success |
| `editor_open` / `image_upload_started` | **No** | Too early / high volume |
| `pricing_viewed` / `sponsor_section_view` | **No** | Awareness only |

**Do not** invent client-side `purchase` events from “Get Pro” clicks or return URLs. Purchases must come from verified payment webhooks if/when Measurement Protocol is explicitly approved.

## Cardinality rules

- Prefer controlled vocabularies listed above.
- Never send emails, names, file names, editor text, tokens, or raw error strings.
- Truncate free-form ids (`campaign_id` ≤ 36 chars, `style_preset` / `font_family` ≤ 64).
