-- OPTIONAL: run in Supabase SQL editor after creating storage buckets.
-- Does not delete or recreate buckets. Review before applying.

-- Buckets (create in Dashboard if missing):
--   sponsor-logos-private  — private
--   sponsor-logos-public   — public read

-- Private bucket: no anon/authenticated direct access (API uses service role).
-- Public bucket: public read of objects only.

-- Example policies (safe to re-run with DROP IF EXISTS):

DROP POLICY IF EXISTS "sponsor_private_no_public_read" ON storage.objects;
DROP POLICY IF EXISTS "sponsor_public_read" ON storage.objects;

-- Deny public reads on private logos (explicit; default private bucket already blocks).
-- Service role bypasses RLS for uploads/downloads in API routes.

CREATE POLICY "sponsor_public_read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'sponsor-logos-public');

-- Authenticated users cannot write to either bucket from the client.
-- All writes go through Next.js API routes with the service role key.
