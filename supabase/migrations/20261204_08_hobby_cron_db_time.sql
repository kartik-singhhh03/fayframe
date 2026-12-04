-- Hobby-safe scheduling: ten-minute holds + public visibility use database time.
-- Daily Vercel cron is housekeeping only — never required for correctness.

-- ---------------------------------------------------------------------------
-- 1) Stronger atomic reserve: release expired holds + cancel orphan apps first
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sponsor_reserve_slot(
  p_slot_number smallint,
  p_application_id uuid,
  p_hold_minutes integer DEFAULT 10
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slot public.sponsor_slots%ROWTYPE;
  v_until timestamptz := now() + make_interval(mins => greatest(1, p_hold_minutes));
BEGIN
  -- Release expired holds transactionally before assigning ownership
  PERFORM public.sponsor_release_expired_holds();

  SELECT * INTO v_slot
  FROM public.sponsor_slots
  WHERE slot_number = p_slot_number
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_not_found');
  END IF;

  -- Treat expired holds as available even if a concurrent writer raced
  IF v_slot.status = 'held'
     AND v_slot.held_until IS NOT NULL
     AND v_slot.held_until <= now() THEN
    UPDATE public.sponsor_slots
    SET status = 'available',
        current_application_id = NULL,
        held_until = NULL,
        updated_at = now()
    WHERE id = v_slot.id;
    v_slot.status := 'available';
    v_slot.current_application_id := NULL;
    v_slot.held_until := NULL;
  END IF;

  IF v_slot.status = 'held'
     AND v_slot.held_until IS NOT NULL
     AND v_slot.held_until > now()
     AND v_slot.current_application_id IS DISTINCT FROM p_application_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_held');
  END IF;

  IF v_slot.status IN ('active','pending_review','paused','unavailable')
     AND v_slot.current_application_id IS DISTINCT FROM p_application_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_unavailable');
  END IF;

  UPDATE public.sponsor_slots
  SET status = 'held',
      current_application_id = p_application_id,
      held_until = v_until,
      updated_at = now()
  WHERE id = v_slot.id;

  UPDATE public.sponsor_applications
  SET application_status = 'held',
      slot_id = v_slot.id,
      slot_number = p_slot_number,
      updated_at = now()
  WHERE id = p_application_id;

  RETURN jsonb_build_object(
    'ok', true,
    'slot_id', v_slot.id,
    'held_until', v_until
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.sponsor_release_expired_holds()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  WITH released AS (
    UPDATE public.sponsor_slots
    SET status = 'available',
        current_application_id = NULL,
        held_until = NULL,
        updated_at = now()
    WHERE status = 'held'
      AND held_until IS NOT NULL
      AND held_until <= now()
    RETURNING id, current_application_id
  ),
  apps AS (
    UPDATE public.sponsor_applications a
    SET application_status = 'cancelled',
        updated_at = now()
    WHERE a.id IN (
      SELECT current_application_id FROM released WHERE current_application_id IS NOT NULL
    )
      AND a.application_status IN ('held','checkout_pending','payment_pending')
    RETURNING 1
  )
  SELECT count(*)::integer INTO n FROM released;
  RETURN n;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2) Public visibility — DB-time eligibility (no cron dependence)
-- ---------------------------------------------------------------------------
-- Allow anon to evaluate the join column used by the public view
GRANT SELECT (slot_id) ON public.sponsor_applications TO anon;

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
  AND s.current_application_id = a.id
  AND a.logo_public_url IS NOT NULL
  AND (a.campaign_start IS NULL OR a.campaign_start <= now())
  AND (a.campaign_end IS NULL OR a.campaign_end > now());

GRANT SELECT ON public.sponsor_public_active TO anon, authenticated;

COMMENT ON VIEW public.sponsor_public_active IS
  'Public-safe active sponsor creatives. Excludes expired/paused/unowned via database time; no cron required.';

-- ---------------------------------------------------------------------------
-- 3) Daily housekeeping RPC (idempotent, advisory-locked)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sponsor_run_housekeeping()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  got_lock boolean;
  holds_released integer := 0;
  apps_expired integer := 0;
  slots_released integer := 0;
  presence_deleted integer := 0;
BEGIN
  got_lock := pg_try_advisory_xact_lock(87201404);
  IF NOT got_lock THEN
    RETURN jsonb_build_object('ok', true, 'skipped', 'lock_held');
  END IF;

  holds_released := public.sponsor_release_expired_holds();

  WITH expired AS (
    UPDATE public.sponsor_applications
    SET application_status = 'expired',
        updated_at = now()
    WHERE application_status IN ('active', 'cancel_at_period_end', 'paused')
      AND campaign_end IS NOT NULL
      AND campaign_end <= now()
    RETURNING id, slot_id
  ),
  freed AS (
    UPDATE public.sponsor_slots s
    SET status = 'available',
        current_application_id = NULL,
        held_until = NULL,
        updated_at = now()
    FROM expired e
    WHERE s.id = e.slot_id
      AND s.current_application_id = e.id
    RETURNING s.id
  )
  SELECT
    (SELECT count(*)::integer FROM expired),
    (SELECT count(*)::integer FROM freed)
  INTO apps_expired, slots_released;

  DELETE FROM public.presence_sessions
  WHERE last_seen < now() - interval '10 minutes';
  GET DIAGNOSTICS presence_deleted = ROW_COUNT;

  RETURN jsonb_build_object(
    'ok', true,
    'holdsReleased', holds_released,
    'expiredApplications', apps_expired,
    'slotsReleased', slots_released,
    'presenceDeleted', presence_deleted
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sponsor_run_housekeeping() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sponsor_run_housekeeping() TO service_role;

COMMENT ON FUNCTION public.sponsor_run_housekeeping() IS
  'Daily housekeeping only. Visibility and ten-minute holds use DB time independently.';
