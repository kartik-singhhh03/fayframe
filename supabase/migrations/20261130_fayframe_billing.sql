-- Fayframe additive billing schema (reversible)
-- Does NOT drop profiles or existing rows.
-- Apply in Supabase SQL editor or via CLI after review.

-- Provider-neutral billing columns on profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS billing_provider text,
  ADD COLUMN IF NOT EXISTS dodo_customer_id text,
  ADD COLUMN IF NOT EXISTS dodo_subscription_id text,
  ADD COLUMN IF NOT EXISTS dodo_product_id text,
  ADD COLUMN IF NOT EXISTS subscription_status text,
  ADD COLUMN IF NOT EXISTS subscription_plan text,
  ADD COLUMN IF NOT EXISTS billing_interval text,
  ADD COLUMN IF NOT EXISTS current_period_start timestamptz,
  ADD COLUMN IF NOT EXISTS current_period_end timestamptz,
  ADD COLUMN IF NOT EXISTS cancel_at_period_end boolean DEFAULT false;

-- Keep legacy `paid` and `subscription_id` for existing UI until fully migrated.
-- paid remains a denormalized entitlement flag updated by webhooks.

CREATE UNIQUE INDEX IF NOT EXISTS profiles_dodo_customer_id_uidx
  ON public.profiles (dodo_customer_id)
  WHERE dodo_customer_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_dodo_subscription_id_uidx
  ON public.profiles (dodo_subscription_id)
  WHERE dodo_subscription_id IS NOT NULL;

-- Idempotent webhook ledger
CREATE TABLE IF NOT EXISTS public.billing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider text NOT NULL DEFAULT 'dodo',
  event_id text NOT NULL,
  event_type text NOT NULL,
  payload jsonb,
  processed_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid REFERENCES auth.users (id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS billing_events_provider_event_uidx
  ON public.billing_events (provider, event_id);

ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;

-- Service role handles inserts from webhooks; users can read their own events.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'billing_events'
      AND policyname = 'Users can read own billing events'
  ) THEN
    CREATE POLICY "Users can read own billing events"
      ON public.billing_events
      FOR SELECT
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- Rollback notes (manual):
-- DROP TABLE IF EXISTS public.billing_events;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS billing_provider;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS dodo_customer_id;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS dodo_subscription_id;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS dodo_product_id;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS subscription_status;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS subscription_plan;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS billing_interval;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS current_period_start;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS current_period_end;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS cancel_at_period_end;
