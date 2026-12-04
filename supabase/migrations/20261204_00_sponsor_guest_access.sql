-- Guest sponsorship applications (pay without prior sign-in)
ALTER TABLE public.sponsor_applications
  ADD COLUMN IF NOT EXISTS access_token text;

CREATE UNIQUE INDEX IF NOT EXISTS sponsor_applications_access_token_uidx
  ON public.sponsor_applications (access_token)
  WHERE access_token IS NOT NULL;

-- Allow drafts with null user_id (guest checkout)
-- user_id already nullable via REFERENCES ... ON DELETE SET NULL
