-- Fix sponsor_public_active: keep security_invoker, tighten grants + RLS.
-- Anon may read only approved/active public marketing fields.
-- Does not grant table-wide SELECT on private sponsorship columns.

-- ---------------------------------------------------------------------------
-- 1) Ensure invoker semantics (PG 15+ / Supabase 17)
-- ---------------------------------------------------------------------------
ALTER VIEW public.sponsor_public_active SET (security_invoker = true);

COMMENT ON VIEW public.sponsor_public_active IS
  'Public-safe active sponsor creatives. security_invoker=true; column allowlist only; RLS filters active approved placements.';

-- View is read-only for clients
REVOKE ALL ON public.sponsor_public_active FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sponsor_public_active TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2) Underlying applications — column allowlist for anon only
--    Includes slot_id solely as the join key used by the view (UUID, not PII).
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE public.sponsor_applications FROM anon;

GRANT SELECT (
  id,
  slot_id,
  slot_number,
  brand_name,
  tagline,
  logo_public_url,
  destination_url,
  campaign_start,
  campaign_end,
  application_status
) ON public.sponsor_applications TO anon;

-- Authenticated retain owner dashboard DML; RLS still scopes rows
GRANT SELECT, INSERT, UPDATE ON TABLE public.sponsor_applications TO authenticated;

-- ---------------------------------------------------------------------------
-- 3) Slots — SELECT inventory columns only for anon (no write grants)
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE public.sponsor_slots FROM anon;

GRANT SELECT (
  id,
  slot_number,
  status,
  current_application_id,
  held_until,
  placement_type
) ON public.sponsor_slots TO anon;

-- Authenticated: read inventory; writes go through SECURITY DEFINER RPCs / service role
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLE public.sponsor_slots FROM authenticated;
GRANT SELECT ON TABLE public.sponsor_slots TO authenticated;

-- ---------------------------------------------------------------------------
-- 4) RLS — anon + authenticated may SELECT only currently public placements
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS sponsor_apps_public_active_select ON public.sponsor_applications;
DROP POLICY IF EXISTS sponsor_apps_public_active_select_authenticated ON public.sponsor_applications;

CREATE POLICY sponsor_apps_public_active_select ON public.sponsor_applications
  FOR SELECT
  TO anon, authenticated
  USING (
    application_status = 'active'
    AND logo_public_url IS NOT NULL
    AND (campaign_start IS NULL OR campaign_start <= now())
    AND (campaign_end IS NULL OR campaign_end > now())
    AND EXISTS (
      SELECT 1
      FROM public.sponsor_slots s
      WHERE s.id = sponsor_applications.slot_id
        AND s.status = 'active'
        AND s.current_application_id = sponsor_applications.id
    )
  );

-- Slots: keep public read; ensure no write policies for clients
DROP POLICY IF EXISTS sponsor_slots_public_read ON public.sponsor_slots;
CREATE POLICY sponsor_slots_public_read ON public.sponsor_slots
  FOR SELECT
  TO anon, authenticated
  USING (true);

-- ---------------------------------------------------------------------------
-- 5) Payments / subscriptions — no client grants (service role / owners via RLS)
-- ---------------------------------------------------------------------------
REVOKE ALL ON TABLE public.sponsor_payments FROM PUBLIC, anon;
REVOKE ALL ON TABLE public.sponsor_subscriptions FROM PUBLIC, anon;
-- Owner policies already exist for authenticated SELECT; do not grant anon.

-- ---------------------------------------------------------------------------
-- 6) Align view definition with allowlist + DB-time eligibility (no SELECT *)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.sponsor_public_active
WITH (security_invoker = true)
AS
SELECT
  a.id,
  a.slot_number,
  a.brand_name,
  a.tagline,
  a.logo_public_url,
  a.destination_url,
  a.campaign_start,
  a.campaign_end
FROM public.sponsor_applications a
JOIN public.sponsor_slots s ON s.id = a.slot_id
WHERE a.application_status = 'active'
  AND s.status = 'active'
  AND s.current_application_id = a.id
  AND a.logo_public_url IS NOT NULL
  AND (a.campaign_start IS NULL OR a.campaign_start <= now())
  AND (a.campaign_end IS NULL OR a.campaign_end > now());

ALTER VIEW public.sponsor_public_active SET (security_invoker = true);
REVOKE ALL ON public.sponsor_public_active FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.sponsor_public_active TO anon, authenticated;
