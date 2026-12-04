-- Clients must not mutate payment/subscription rows; service role + webhooks own writes.
-- Owners retain SELECT via existing RLS policies.

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.sponsor_payments FROM authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.sponsor_subscriptions FROM authenticated;

GRANT SELECT ON TABLE public.sponsor_payments TO authenticated;
GRANT SELECT ON TABLE public.sponsor_subscriptions TO authenticated;
