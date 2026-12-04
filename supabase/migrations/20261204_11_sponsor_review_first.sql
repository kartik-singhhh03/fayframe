-- Review-first sponsorship: submit free → admin approve → pay within 48h → live.
-- Additive. Preserves existing rows and payment history.

-- ---------------------------------------------------------------------------
-- 1) New columns
-- ---------------------------------------------------------------------------
ALTER TABLE public.sponsor_applications
  ADD COLUMN IF NOT EXISTS submission_channel text
    CHECK (submission_channel IS NULL OR submission_channel IN ('online', 'email')),
  ADD COLUMN IF NOT EXISTS requested_changes text,
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS payment_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS payment_token_hash text,
  ADD COLUMN IF NOT EXISTS payment_token_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_pricing_snapshot jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS sponsor_applications_payment_token_hash_uidx
  ON public.sponsor_applications (payment_token_hash)
  WHERE payment_token_hash IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 2) Expand application_status CHECK
-- ---------------------------------------------------------------------------
ALTER TABLE public.sponsor_applications
  DROP CONSTRAINT IF EXISTS sponsor_applications_application_status_check;

ALTER TABLE public.sponsor_applications
  ADD CONSTRAINT sponsor_applications_application_status_check
  CHECK (application_status IN (
    'draft',
    'held',
    'checkout_pending',
    'payment_pending',
    'pending_review',
    'changes_requested',
    'approved_awaiting_payment',
    'approved_payment_expired',
    'active',
    'rejected',
    'rejected_refund_pending',
    'rejected_refunded',
    'paused',
    'cancel_at_period_end',
    'expired',
    'payment_failed',
    'slot_conflict_refund',
    'cancelled'
  ));

-- ---------------------------------------------------------------------------
-- 3) Expire unpaid approvals (DB-time; call from housekeeping / before approve)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sponsor_expire_unpaid_approvals()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n integer;
BEGIN
  WITH expired AS (
    UPDATE public.sponsor_applications a
    SET application_status = 'approved_payment_expired',
        payment_token_hash = NULL,
        payment_token_expires_at = NULL,
        updated_at = now()
    WHERE a.application_status IN ('approved_awaiting_payment', 'checkout_pending')
      AND a.payment_deadline IS NOT NULL
      AND a.payment_deadline <= now()
    RETURNING a.id, a.slot_id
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
      AND s.status IN ('held', 'pending_review')
    RETURNING s.id
  )
  SELECT count(*)::integer INTO n FROM expired;
  RETURN n;
END;
$$;

-- ---------------------------------------------------------------------------
-- 4) Approve for payment — reserve slot 48h, do NOT publish
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sponsor_approve_for_payment(
  p_application_id uuid,
  p_admin_id uuid DEFAULT NULL,
  p_deadline_hours integer DEFAULT 48
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_app public.sponsor_applications%ROWTYPE;
  v_slot public.sponsor_slots%ROWTYPE;
  v_until timestamptz := now() + make_interval(hours => greatest(1, p_deadline_hours));
BEGIN
  PERFORM public.sponsor_expire_unpaid_approvals();
  PERFORM public.sponsor_release_expired_holds();

  SELECT * INTO v_app
  FROM public.sponsor_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  IF v_app.application_status NOT IN ('pending_review', 'changes_requested') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_state');
  END IF;

  IF v_app.slot_number IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_slot');
  END IF;

  SELECT * INTO v_slot
  FROM public.sponsor_slots
  WHERE slot_number = v_app.slot_number
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_not_found');
  END IF;

  -- Treat expired holds as available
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
  END IF;

  IF v_slot.status IN ('active', 'paused', 'unavailable', 'pending_review')
     AND v_slot.current_application_id IS DISTINCT FROM p_application_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_unavailable');
  END IF;

  IF v_slot.status = 'held'
     AND v_slot.held_until IS NOT NULL
     AND v_slot.held_until > now()
     AND v_slot.current_application_id IS DISTINCT FROM p_application_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_held');
  END IF;

  UPDATE public.sponsor_slots
  SET status = 'held',
      current_application_id = p_application_id,
      held_until = v_until,
      updated_at = now()
  WHERE id = v_slot.id;

  UPDATE public.sponsor_applications
  SET application_status = 'approved_awaiting_payment',
      slot_id = v_slot.id,
      approved_at = coalesce(approved_at, now()),
      admin_reviewed_by = coalesce(p_admin_id, admin_reviewed_by),
      admin_reviewed_at = now(),
      payment_deadline = v_until,
      updated_at = now()
  WHERE id = p_application_id;

  RETURN jsonb_build_object(
    'ok', true,
    'slot_id', v_slot.id,
    'payment_deadline', v_until
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sponsor_expire_unpaid_approvals() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sponsor_approve_for_payment(uuid, uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sponsor_expire_unpaid_approvals() TO service_role;
GRANT EXECUTE ON FUNCTION public.sponsor_approve_for_payment(uuid, uuid, integer) TO service_role;

-- Hook expire into daily housekeeping
CREATE OR REPLACE FUNCTION public.sponsor_run_housekeeping()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  got_lock boolean;
  holds_released integer := 0;
  unpaid_expired integer := 0;
  apps_expired integer := 0;
  slots_released integer := 0;
  presence_deleted integer := 0;
BEGIN
  got_lock := pg_try_advisory_xact_lock(87201404);
  IF NOT got_lock THEN
    RETURN jsonb_build_object('ok', true, 'skipped', 'lock_held');
  END IF;

  holds_released := public.sponsor_release_expired_holds();
  unpaid_expired := public.sponsor_expire_unpaid_approvals();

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
    'unpaidApprovalsExpired', unpaid_expired,
    'expiredApplications', apps_expired,
    'slotsReleased', slots_released,
    'presenceDeleted', presence_deleted
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- 5) Activate only after verified payment (post-approval)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sponsor_activate_after_payment(
  p_application_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_app public.sponsor_applications%ROWTYPE;
  v_slot public.sponsor_slots%ROWTYPE;
BEGIN
  PERFORM public.sponsor_expire_unpaid_approvals();

  SELECT * INTO v_app
  FROM public.sponsor_applications
  WHERE id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;

  IF v_app.application_status NOT IN (
    'approved_awaiting_payment',
    'checkout_pending',
    'payment_pending'
  ) THEN
    IF v_app.application_status = 'active' THEN
      RETURN jsonb_build_object('ok', true, 'already_active', true);
    END IF;
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_state');
  END IF;

  IF v_app.payment_deadline IS NOT NULL AND v_app.payment_deadline <= now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'payment_deadline_passed');
  END IF;

  IF v_app.slot_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_slot');
  END IF;

  SELECT * INTO v_slot
  FROM public.sponsor_slots
  WHERE id = v_app.slot_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_not_found');
  END IF;

  IF v_slot.current_application_id IS DISTINCT FROM p_application_id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_reassigned');
  END IF;

  UPDATE public.sponsor_applications
  SET application_status = 'active',
      payment_token_hash = NULL,
      payment_token_expires_at = NULL,
      campaign_start = coalesce(campaign_start, now()),
      updated_at = now()
  WHERE id = p_application_id;

  UPDATE public.sponsor_slots
  SET status = 'active',
      current_application_id = p_application_id,
      held_until = NULL,
      updated_at = now()
  WHERE id = v_app.slot_id;

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.sponsor_activate_after_payment(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sponsor_activate_after_payment(uuid) TO service_role;
