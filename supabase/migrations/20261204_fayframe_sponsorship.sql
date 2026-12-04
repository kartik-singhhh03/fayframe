-- Fayframe sponsorship marketplace (separate from Pro entitlements)
-- Apply in Supabase SQL editor or CLI after review.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Slots (exactly 12)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sponsor_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_number smallint NOT NULL UNIQUE CHECK (slot_number BETWEEN 1 AND 12),
  status text NOT NULL DEFAULT 'available'
    CHECK (status IN ('available','held','pending_review','active','paused','unavailable')),
  current_application_id uuid,
  held_until timestamptz,
  placement_type text NOT NULL DEFAULT 'homepage'
    CHECK (placement_type IN ('homepage','tool_rotate')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.sponsor_slots (slot_number, status)
SELECT n, 'available'
FROM generate_series(1, 12) AS n
ON CONFLICT (slot_number) DO NOTHING;

-- ---------------------------------------------------------------------------
-- Applications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sponsor_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  contact_email text NOT NULL,
  brand_name text NOT NULL CHECK (char_length(brand_name) BETWEEN 1 AND 16),
  tagline text NOT NULL CHECK (char_length(tagline) BETWEEN 1 AND 25),
  destination_url text NOT NULL,
  logo_private_path text,
  logo_public_url text,
  slot_id uuid REFERENCES public.sponsor_slots (id),
  slot_number smallint CHECK (slot_number BETWEEN 1 AND 12),
  additional_notes text CHECK (char_length(coalesce(additional_notes, '')) <= 500),
  currency text NOT NULL DEFAULT 'USD' CHECK (currency IN ('USD','INR')),
  recurring_amount_minor integer NOT NULL,
  intro_amount_minor integer NOT NULL,
  application_status text NOT NULL DEFAULT 'draft'
    CHECK (application_status IN (
      'draft','held','checkout_pending','payment_pending','pending_review',
      'active','rejected_refund_pending','rejected_refunded','paused',
      'cancel_at_period_end','expired','payment_failed','slot_conflict_refund','cancelled'
    )),
  terms_accepted_at timestamptz,
  rights_accepted_at timestamptz,
  claims_accepted_at timestamptz,
  admin_reviewed_by uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  admin_reviewed_at timestamptz,
  rejection_reason text,
  approved_at timestamptz,
  campaign_start timestamptz,
  campaign_end timestamptz,
  pending_brand_name text,
  pending_tagline text,
  pending_destination_url text,
  pending_logo_private_path text,
  pending_moderation_status text
    CHECK (pending_moderation_status IS NULL OR pending_moderation_status IN ('pending','approved','rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sponsor_slots
  DROP CONSTRAINT IF EXISTS sponsor_slots_current_application_id_fkey;
ALTER TABLE public.sponsor_slots
  ADD CONSTRAINT sponsor_slots_current_application_id_fkey
  FOREIGN KEY (current_application_id)
  REFERENCES public.sponsor_applications (id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS sponsor_applications_status_idx
  ON public.sponsor_applications (application_status);
CREATE INDEX IF NOT EXISTS sponsor_applications_user_idx
  ON public.sponsor_applications (user_id);
CREATE INDEX IF NOT EXISTS sponsor_applications_slot_idx
  ON public.sponsor_applications (slot_id);

-- ---------------------------------------------------------------------------
-- Subscriptions / payments / webhooks / stats / audit
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sponsor_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.sponsor_applications (id) ON DELETE CASCADE,
  dodo_customer_id text,
  dodo_subscription_id text UNIQUE,
  dodo_product_id text,
  dodo_checkout_session_id text,
  current_status text NOT NULL DEFAULT 'pending',
  currency text,
  amount_minor integer,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sponsor_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.sponsor_applications (id) ON DELETE CASCADE,
  dodo_payment_id text UNIQUE,
  amount_minor integer,
  currency text,
  payment_status text NOT NULL DEFAULT 'pending',
  refund_id text,
  refund_status text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sponsor_webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dodo_event_id text NOT NULL UNIQUE,
  event_type text NOT NULL,
  payload_hash text,
  processing_status text NOT NULL DEFAULT 'processed',
  payload jsonb,
  processed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sponsor_daily_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sponsor_application_id uuid NOT NULL REFERENCES public.sponsor_applications (id) ON DELETE CASCADE,
  date date NOT NULL,
  placement text NOT NULL CHECK (placement IN ('homepage','studio','remove_background')),
  impressions integer NOT NULL DEFAULT 0,
  clicks integer NOT NULL DEFAULT 0,
  UNIQUE (sponsor_application_id, date, placement)
);

CREATE TABLE IF NOT EXISTS public.sponsor_admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  application_id uuid REFERENCES public.sponsor_applications (id) ON DELETE SET NULL,
  action text NOT NULL,
  reason text,
  meta jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Atomic slot reservation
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
  -- Release expired holds first
  UPDATE public.sponsor_slots
  SET status = 'available',
      current_application_id = NULL,
      held_until = NULL,
      updated_at = now()
  WHERE status = 'held'
    AND held_until IS NOT NULL
    AND held_until < now();

  SELECT * INTO v_slot
  FROM public.sponsor_slots
  WHERE slot_number = p_slot_number
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'slot_not_found');
  END IF;

  IF v_slot.status = 'held'
     AND v_slot.held_until IS NOT NULL
     AND v_slot.held_until >= now()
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
      AND held_until < now()
    RETURNING current_application_id
  ),
  apps AS (
    UPDATE public.sponsor_applications a
    SET application_status = 'cancelled',
        updated_at = now()
    WHERE a.id IN (SELECT current_application_id FROM released WHERE current_application_id IS NOT NULL)
      AND a.application_status IN ('held','checkout_pending','payment_pending')
    RETURNING 1
  )
  SELECT count(*)::integer INTO n FROM released;
  RETURN n;
END;
$$;

CREATE OR REPLACE FUNCTION public.sponsor_activate_approved(
  p_application_id uuid,
  p_admin_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_app public.sponsor_applications%ROWTYPE;
BEGIN
  SELECT * INTO v_app FROM public.sponsor_applications WHERE id = p_application_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'not_found');
  END IF;
  IF v_app.application_status NOT IN ('pending_review','paused') THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_state');
  END IF;

  UPDATE public.sponsor_applications
  SET application_status = 'active',
      approved_at = coalesce(approved_at, now()),
      admin_reviewed_by = coalesce(p_admin_id, admin_reviewed_by),
      admin_reviewed_at = now(),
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

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
ALTER TABLE public.sponsor_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_daily_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sponsor_admin_audit_log ENABLE ROW LEVEL SECURITY;

-- Public can read slot inventory (no PII)
DO $$ BEGIN
  CREATE POLICY sponsor_slots_public_read ON public.sponsor_slots
    FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Owners read own applications
DO $$ BEGIN
  CREATE POLICY sponsor_apps_owner_select ON public.sponsor_applications
    FOR SELECT USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY sponsor_apps_owner_insert ON public.sponsor_applications
    FOR INSERT WITH CHECK (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY sponsor_apps_owner_update ON public.sponsor_applications
    FOR UPDATE USING (auth.uid() = user_id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY sponsor_subs_owner_select ON public.sponsor_subscriptions
    FOR SELECT USING (
      EXISTS (
        SELECT 1 FROM public.sponsor_applications a
        WHERE a.id = application_id AND a.user_id = auth.uid()
      )
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY sponsor_payments_owner_select ON public.sponsor_payments
    FOR SELECT USING (
      EXISTS (
        SELECT 1 FROM public.sponsor_applications a
        WHERE a.id = application_id AND a.user_id = auth.uid()
      )
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE POLICY sponsor_stats_owner_select ON public.sponsor_daily_stats
    FOR SELECT USING (
      EXISTS (
        SELECT 1 FROM public.sponsor_applications a
        WHERE a.id = sponsor_application_id AND a.user_id = auth.uid()
      )
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Active public creatives for rendering (limited columns via view)
CREATE OR REPLACE VIEW public.sponsor_public_active AS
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

COMMENT ON TABLE public.sponsor_applications IS
  'Sponsorship applications — NEVER grant profiles.paid / Pro from these rows.';
