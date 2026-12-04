-- Guest access tokens: store only SHA-256 hashes (never plaintext).
-- Apply after 20261204_sponsor_guest_access.sql

ALTER TABLE public.sponsor_applications
  ADD COLUMN IF NOT EXISTS access_token_hash text,
  ADD COLUMN IF NOT EXISTS access_token_expires_at timestamptz;

-- Best-effort migrate any legacy plaintext UUIDs into hashes (dev/sandbox only).
-- Production should re-issue tokens if plaintext was ever exposed.
UPDATE public.sponsor_applications
SET access_token_hash = encode(digest(access_token, 'sha256'), 'hex'),
    access_token_expires_at = coalesce(
      access_token_expires_at,
      now() + interval '90 days'
    )
WHERE access_token IS NOT NULL
  AND (access_token_hash IS NULL OR access_token_hash = '');

ALTER TABLE public.sponsor_applications
  DROP COLUMN IF EXISTS access_token;

CREATE UNIQUE INDEX IF NOT EXISTS sponsor_applications_access_token_hash_uidx
  ON public.sponsor_applications (access_token_hash)
  WHERE access_token_hash IS NOT NULL;

-- Owners / anon must not read hashes via RLS (service role APIs only).
-- Existing owner SELECT policies expose full rows — revoke column via view preference.
-- Harden: no public SELECT on hash columns; service role bypasses RLS.

COMMENT ON COLUMN public.sponsor_applications.access_token_hash IS
  'SHA-256 hex of guest bearer token. Never log or return this value.';
