-- House promotions (internal FEATURED BY FAYFRAME placements) + activity display mode.
-- Does not alter paid sponsor_slots / sponsor_applications inventory or payment flow.
-- Presence active window extended to 5 minutes for admin analytics definition.

-- ---------------------------------------------------------------------------
-- App settings (admin-controlled display mode for public activity badge)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.app_settings FROM PUBLIC, anon, authenticated;

INSERT INTO public.app_settings (key, value)
VALUES ('activity_display_mode', 'demo_preview')
ON CONFLICT (key) DO NOTHING;

COMMENT ON TABLE public.app_settings IS
  'Server-managed feature settings. Public clients never write; admins via service role.';

-- ---------------------------------------------------------------------------
-- House promotions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.house_promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_name text NOT NULL,
  tagline text NOT NULL,
  destination_url text NOT NULL,
  logo_path text NOT NULL,
  logo_public_url text NOT NULL,
  logo_alt text,
  description text,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'scheduled', 'active', 'paused', 'archived')),
  preferred_slot_number int NULL CHECK (
    preferred_slot_number IS NULL
    OR (preferred_slot_number >= 1 AND preferred_slot_number <= 12)
  ),
  sort_order int NOT NULL DEFAULT 100,
  starts_at timestamptz NULL,
  ends_at timestamptz NULL,
  internal_notes text,
  created_by uuid NULL REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz NULL,
  CONSTRAINT house_promotions_window_chk CHECK (
    starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at
  ),
  CONSTRAINT house_promotions_brand_len CHECK (char_length(brand_name) BETWEEN 1 AND 64),
  CONSTRAINT house_promotions_tagline_len CHECK (char_length(tagline) BETWEEN 1 AND 80),
  CONSTRAINT house_promotions_url_https CHECK (destination_url ~* '^https://')
);

CREATE INDEX IF NOT EXISTS house_promotions_status_sort_idx
  ON public.house_promotions (status, sort_order ASC, created_at DESC);

CREATE INDEX IF NOT EXISTS house_promotions_schedule_idx
  ON public.house_promotions (starts_at, ends_at)
  WHERE status IN ('scheduled', 'active');

CREATE TABLE IF NOT EXISTS public.house_promotion_audit_log (
  id bigserial PRIMARY KEY,
  promotion_id uuid REFERENCES public.house_promotions(id) ON DELETE SET NULL,
  admin_user_id uuid NULL,
  admin_email text,
  action text NOT NULL,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS house_promotion_audit_promo_idx
  ON public.house_promotion_audit_log (promotion_id, created_at DESC);

ALTER TABLE public.house_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.house_promotion_audit_log ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.house_promotions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.house_promotion_audit_log FROM PUBLIC, anon, authenticated;

-- Public may only read promotions that are eligible right now (server clock).
CREATE OR REPLACE FUNCTION public.house_promotions_public_list()
RETURNS TABLE (
  id uuid,
  brand_name text,
  tagline text,
  destination_url text,
  logo_public_url text,
  logo_alt text,
  preferred_slot_number int,
  sort_order int
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    p.id,
    p.brand_name,
    p.tagline,
    p.destination_url,
    p.logo_public_url,
    p.logo_alt,
    p.preferred_slot_number,
    p.sort_order
  FROM public.house_promotions p
  WHERE p.status IN ('active', 'scheduled')
    AND (p.starts_at IS NULL OR p.starts_at <= now())
    AND (p.ends_at IS NULL OR p.ends_at > now())
    AND p.logo_public_url IS NOT NULL
    AND char_length(p.logo_public_url) > 0
  ORDER BY p.sort_order ASC, p.created_at ASC;
$$;

REVOKE ALL ON FUNCTION public.house_promotions_public_list() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.house_promotions_public_list() TO anon, authenticated;

COMMENT ON TABLE public.house_promotions IS
  'Internal Fayframe house promotions. Never creates Dodo payments or paid sponsor rows.';

-- ---------------------------------------------------------------------------
-- Presence: 5-minute active window + optional authenticated flag
-- ---------------------------------------------------------------------------
ALTER TABLE public.presence_sessions
  ADD COLUMN IF NOT EXISTS is_authenticated boolean NOT NULL DEFAULT false;

DROP FUNCTION IF EXISTS public.presence_heartbeat(text);
DROP FUNCTION IF EXISTS public.presence_heartbeat(text, boolean);

CREATE OR REPLACE FUNCTION public.presence_heartbeat(
  p_session_key text,
  p_is_authenticated boolean DEFAULT false
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_session_key IS NULL OR char_length(p_session_key) < 32 OR char_length(p_session_key) > 128 THEN
    RAISE EXCEPTION 'invalid session key';
  END IF;

  IF p_session_key !~ '^[a-f0-9]{32,128}$' THEN
    RAISE EXCEPTION 'invalid session key format';
  END IF;

  INSERT INTO public.presence_sessions (session_key, last_seen, is_authenticated)
  VALUES (p_session_key, now(), COALESCE(p_is_authenticated, false))
  ON CONFLICT (session_key)
  DO UPDATE SET
    last_seen = EXCLUDED.last_seen,
    is_authenticated = EXCLUDED.is_authenticated;

  -- Bounded cleanup of abandoned sessions (older than 48h). Active window is 5 minutes.
  DELETE FROM public.presence_sessions
  WHERE last_seen < now() - interval '48 hours';
END;
$$;

CREATE OR REPLACE FUNCTION public.presence_active_count()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT count(*)::integer
  FROM public.presence_sessions
  WHERE last_seen >= now() - interval '5 minutes';
$$;

CREATE OR REPLACE FUNCTION public.presence_active_breakdown()
RETURNS TABLE (
  total integer,
  authenticated integer,
  anonymous integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT
    count(*)::integer AS total,
    count(*) FILTER (WHERE is_authenticated)::integer AS authenticated,
    count(*) FILTER (WHERE NOT is_authenticated)::integer AS anonymous
  FROM public.presence_sessions
  WHERE last_seen >= now() - interval '5 minutes';
$$;

REVOKE ALL ON FUNCTION public.presence_heartbeat(text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.presence_heartbeat(text, boolean) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.presence_active_breakdown() FROM PUBLIC;
-- Breakdown is admin-only via service role; do not grant to anon.
GRANT EXECUTE ON FUNCTION public.presence_active_count() TO anon, authenticated;

COMMENT ON FUNCTION public.presence_active_count() IS
  'Unique hashed visitor keys with heartbeat in the last 5 minutes.';
