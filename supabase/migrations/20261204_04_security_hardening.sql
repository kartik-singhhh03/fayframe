-- Security hardening: migration metadata + public sponsor exposure
-- Addresses Advisor: RLS disabled on _fayframe_migrations,
-- and unsafe exposure via sponsor_public_active.

-- ---------------------------------------------------------------------------
-- 1) Migration ledger — RLS on, no client grants
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public._fayframe_migrations (
  id text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public._fayframe_migrations ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public._fayframe_migrations FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public._fayframe_migrations IS
  'Internal migration ledger. RLS enabled; no client grants. Tooling uses DATABASE_URL.';

-- ---------------------------------------------------------------------------
-- 2) Public sponsor view — security_invoker + column-limited anon grants
--    so marketing fields are readable without leaking emails/tokens/paths.
-- ---------------------------------------------------------------------------

REVOKE ALL ON TABLE public.sponsor_applications FROM anon;
GRANT SELECT (
  id,
  slot_number,
  brand_name,
  tagline,
  logo_public_url,
  destination_url,
  campaign_start,
  campaign_end,
  application_status
) ON public.sponsor_applications TO anon;

-- Authenticated keep broader select for owner dashboard (RLS still applies)
GRANT SELECT, INSERT, UPDATE ON TABLE public.sponsor_applications TO authenticated;

DO $$ BEGIN
  CREATE POLICY sponsor_apps_public_active_select ON public.sponsor_applications
    FOR SELECT TO anon
    USING (
      application_status = 'active'
      AND logo_public_url IS NOT NULL
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DROP VIEW IF EXISTS public.sponsor_public_active;

CREATE VIEW public.sponsor_public_active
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
  AND a.logo_public_url IS NOT NULL;

GRANT SELECT ON public.sponsor_public_active TO anon, authenticated;

COMMENT ON VIEW public.sponsor_public_active IS
  'Public-safe active sponsor creatives. security_invoker=true; anon column grants exclude PII.';
