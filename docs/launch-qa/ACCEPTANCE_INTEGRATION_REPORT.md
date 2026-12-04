# Fayframe acceptance integration report

Generated: 2026-12-04T07:38:47.839Z  
Updated: 2026-12-04 (sponsor_public_active security fix)

## Summary counts

- **PASS**: 23
- **BLOCKED**: 1 (Dodo API key — unrelated)

### Security FAIL remediation

Previously **FAIL**: `anon_can_read_public_sponsor_view` (`permission denied` — missing anon `slot_id` grant under `security_invoker`).

**Now PASS** after migrations `20261204_08` / `09` / `10`:

- `ALTER VIEW … SET (security_invoker = true)` confirmed on PG 17.12
- Anon column allowlist includes join key `slot_id` only (not PII)
- View grants: SELECT only
- Slot writes revoked from anon
- Real anon-key suite `scripts/test-sponsor-public-anon.mjs`: **13/13 PASS**
- See `docs/SECURITY_AUDIT.md`

## Results

| Area | Check | Status | Detail |
| --- | --- | --- | --- |
| config | local_editor_false | PASS | NEXT_PUBLIC_LOCAL_EDITOR=false |
| config | dodo_live_gates_off | PASS | pro=false sponsor=false |
| config | dodo_api_configured | BLOCKED | DODO_PAYMENTS_API_KEY missing |
| security | migrations_rls_enabled | PASS | rls=true |
| security | migrations_no_client_grants | PASS | none |
| security | anon_cannot_read_migrations | PASS | permission denied for table _fayframe_migrations |
| security | sponsor_public_active_security_invoker | PASS | security_invoker=true |
| security | anon_can_read_public_sponsor_view | PASS | rows=0 |
| security | public_view_hides_contact_email | PASS | column sponsor_public_active.contact_email does not exist |
| storage | private_bucket_exists | PASS |  |
| storage | private_bucket_is_private | PASS | public=false |
| storage | public_bucket_exists | PASS |  |
| storage | public_bucket_is_public | PASS | public=true |
| storage | service_upload_png | PASS | acceptance/1796369923685/a.png |
| storage | private_png_not_publicly_readable | PASS | HTTP 400 |
| storage | service_upload_jpeg | PASS | acceptance/1796369923685/a.jpg |
| storage | private_jpeg_not_publicly_readable | PASS | HTTP 400 |
| storage | service_upload_webp | PASS | acceptance/1796369923685/a.webp |
| storage | private_webp_not_publicly_readable | PASS | HTTP 400 |
| storage | oversized_rejected_or_limited | PASS | The object exceeded the maximum allowed size |
| storage | anon_cannot_upload_private | PASS | new row violates row-level security policy |
| storage | anon_cannot_upload_public | PASS | new row violates row-level security policy |
| security | profile_entitlement_trigger | PASS |  |
| security | anon_cannot_list_profiles | PASS | rows=0 |
