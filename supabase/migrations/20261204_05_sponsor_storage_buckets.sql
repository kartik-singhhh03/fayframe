-- Create sponsor logo storage buckets (idempotent).
-- Private: advertiser uploads before approval.
-- Public: approved logos only (copied by admin workflow).

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'sponsor-logos-private',
  'sponsor-logos-private',
  false,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types
WHERE
  storage.buckets.public = false;

INSERT INTO storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
VALUES (
  'sponsor-logos-public',
  'sponsor-logos-public',
  true,
  2097152,
  ARRAY['image/png', 'image/jpeg', 'image/webp']::text[]
)
ON CONFLICT (id) DO UPDATE
SET
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types
WHERE
  storage.buckets.public = true;

-- Fail loudly if privacy is wrong (do not silently flip public↔private)
DO $$
DECLARE
  priv_public boolean;
  pub_public boolean;
BEGIN
  SELECT public INTO priv_public FROM storage.buckets WHERE id = 'sponsor-logos-private';
  SELECT public INTO pub_public FROM storage.buckets WHERE id = 'sponsor-logos-public';

  IF priv_public IS NULL THEN
    RAISE EXCEPTION 'sponsor-logos-private bucket missing after insert';
  END IF;
  IF pub_public IS NULL THEN
    RAISE EXCEPTION 'sponsor-logos-public bucket missing after insert';
  END IF;
  IF priv_public IS TRUE THEN
    RAISE EXCEPTION 'sponsor-logos-private exists but is PUBLIC — refuse to continue';
  END IF;
  IF pub_public IS FALSE THEN
    RAISE EXCEPTION 'sponsor-logos-public exists but is PRIVATE — refuse to continue';
  END IF;
END $$;

-- Storage policies (re-runnable)
DROP POLICY IF EXISTS "sponsor_public_read" ON storage.objects;
CREATE POLICY "sponsor_public_read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'sponsor-logos-public');

-- No anon/authenticated INSERT/UPDATE/DELETE on either bucket.
-- All writes use the service role from Next.js API routes.
DROP POLICY IF EXISTS "sponsor_private_no_client_write" ON storage.objects;
DROP POLICY IF EXISTS "sponsor_public_no_client_write" ON storage.objects;
