-- Prevent clients from self-granting Pro / mutating billing fields.
-- Allowed client updates: full_name, avatar_url, updated_at, email (display sync).

CREATE OR REPLACE FUNCTION public.protect_profile_entitlements()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- service_role bypasses RLS; JWT role for user sessions is authenticated
  IF coalesce(auth.role(), '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  NEW.paid := OLD.paid;
  NEW.subscription_id := OLD.subscription_id;
  NEW.billing_provider := OLD.billing_provider;
  NEW.dodo_customer_id := OLD.dodo_customer_id;
  NEW.dodo_subscription_id := OLD.dodo_subscription_id;
  NEW.dodo_product_id := OLD.dodo_product_id;
  NEW.subscription_status := OLD.subscription_status;
  NEW.subscription_plan := OLD.subscription_plan;
  NEW.billing_interval := OLD.billing_interval;
  NEW.current_period_start := OLD.current_period_start;
  NEW.current_period_end := OLD.current_period_end;
  NEW.cancel_at_period_end := OLD.cancel_at_period_end;
  NEW.id := OLD.id;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_entitlements_trg ON public.profiles;
CREATE TRIGGER protect_profile_entitlements_trg
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_entitlements();

COMMENT ON FUNCTION public.protect_profile_entitlements() IS
  'Blocks client updates to paid/billing columns; service_role webhooks may change them.';

-- Allow authenticated users to insert their own missing profile row
DO $$ BEGIN
  CREATE POLICY "Users can insert own profile"
    ON public.profiles
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
