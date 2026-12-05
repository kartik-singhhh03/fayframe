-- Server-authoritative free download quota (3 successful exports).
-- Separate from profiles.images_generated (subject separation / generation).

CREATE TABLE IF NOT EXISTS public.export_download_usage (
  subject_key text PRIMARY KEY,
  subject_type text NOT NULL CHECK (subject_type IN ('user', 'visitor')),
  downloads_used integer NOT NULL DEFAULT 0 CHECK (downloads_used >= 0),
  linked_user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS export_download_usage_linked_user_idx
  ON public.export_download_usage (linked_user_id)
  WHERE linked_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.export_download_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_key text NOT NULL REFERENCES public.export_download_usage (subject_key) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  tool_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT export_download_events_idempotency_key UNIQUE (idempotency_key)
);

CREATE INDEX IF NOT EXISTS export_download_events_subject_idx
  ON public.export_download_events (subject_key, created_at DESC);

ALTER TABLE public.export_download_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_download_events ENABLE ROW LEVEL SECURITY;

-- No direct client policies — service_role / SECURITY DEFINER RPCs only.
REVOKE ALL ON public.export_download_usage FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.export_download_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.export_download_usage TO service_role;
GRANT ALL ON public.export_download_events TO service_role;

CREATE OR REPLACE FUNCTION public.get_export_download_quota(
  p_subject_key text,
  p_limit integer DEFAULT 3
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_used integer := 0;
BEGIN
  IF p_subject_key IS NULL OR length(trim(p_subject_key)) < 8 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_subject');
  END IF;

  SELECT downloads_used INTO v_used
  FROM public.export_download_usage
  WHERE subject_key = p_subject_key;

  IF NOT FOUND THEN
    v_used := 0;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'downloads_used', v_used,
    'downloads_remaining', GREATEST(0, p_limit - v_used),
    'limit', p_limit,
    'exhausted', v_used >= p_limit
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_export_download(
  p_subject_key text,
  p_subject_type text,
  p_idempotency_key text,
  p_limit integer DEFAULT 3,
  p_tool_name text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_used integer := 0;
  v_existing text;
BEGIN
  IF p_subject_key IS NULL OR length(trim(p_subject_key)) < 8 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_subject');
  END IF;
  IF p_subject_type IS NULL OR p_subject_type NOT IN ('user', 'visitor') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_subject_type');
  END IF;
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) < 8 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'invalid_idempotency');
  END IF;

  -- Idempotent replay: same export must not consume twice.
  SELECT subject_key INTO v_existing
  FROM public.export_download_events
  WHERE idempotency_key = p_idempotency_key;

  IF FOUND THEN
    SELECT downloads_used INTO v_used
    FROM public.export_download_usage
    WHERE subject_key = p_subject_key;

    IF NOT FOUND THEN
      v_used := 0;
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'downloads_used', coalesce(v_used, 0),
      'downloads_remaining', GREATEST(0, p_limit - coalesce(v_used, 0)),
      'limit', p_limit,
      'exhausted', coalesce(v_used, 0) >= p_limit
    );
  END IF;

  INSERT INTO public.export_download_usage (subject_key, subject_type, downloads_used)
  VALUES (p_subject_key, p_subject_type, 0)
  ON CONFLICT (subject_key) DO NOTHING;

  SELECT downloads_used INTO v_used
  FROM public.export_download_usage
  WHERE subject_key = p_subject_key
  FOR UPDATE;

  IF v_used >= p_limit THEN
    RETURN jsonb_build_object(
      'ok', false,
      'code', 'quota_exhausted',
      'downloads_used', v_used,
      'downloads_remaining', 0,
      'limit', p_limit,
      'exhausted', true
    );
  END IF;

  UPDATE public.export_download_usage
  SET downloads_used = v_used + 1,
      updated_at = now()
  WHERE subject_key = p_subject_key;

  INSERT INTO public.export_download_events (subject_key, idempotency_key, tool_name)
  VALUES (p_subject_key, p_idempotency_key, p_tool_name);

  v_used := v_used + 1;

  RETURN jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'downloads_used', v_used,
    'downloads_remaining', GREATEST(0, p_limit - v_used),
    'limit', p_limit,
    'exhausted', v_used >= p_limit
  );
END;
$$;

-- Merge visitor usage into an authenticated user (max of both; never reduce).
CREATE OR REPLACE FUNCTION public.merge_export_download_usage(
  p_visitor_key text,
  p_user_key text,
  p_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_visitor_used integer := 0;
  v_user_used integer := 0;
  v_merged integer := 0;
BEGIN
  IF p_visitor_key IS NULL OR p_user_key IS NULL OR p_user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_args');
  END IF;

  SELECT downloads_used INTO v_visitor_used
  FROM public.export_download_usage
  WHERE subject_key = p_visitor_key;

  IF NOT FOUND THEN
    v_visitor_used := 0;
  END IF;

  INSERT INTO public.export_download_usage (subject_key, subject_type, downloads_used, linked_user_id)
  VALUES (p_user_key, 'user', 0, p_user_id)
  ON CONFLICT (subject_key) DO UPDATE
    SET linked_user_id = EXCLUDED.linked_user_id;

  SELECT downloads_used INTO v_user_used
  FROM public.export_download_usage
  WHERE subject_key = p_user_key
  FOR UPDATE;

  v_merged := GREATEST(coalesce(v_user_used, 0), coalesce(v_visitor_used, 0));

  UPDATE public.export_download_usage
  SET downloads_used = v_merged,
      linked_user_id = p_user_id,
      updated_at = now()
  WHERE subject_key = p_user_key;

  IF v_visitor_used > 0 AND p_visitor_key <> p_user_key THEN
    UPDATE public.export_download_usage
    SET linked_user_id = p_user_id,
        updated_at = now()
    WHERE subject_key = p_visitor_key;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'downloads_used', v_merged,
    'visitor_used', coalesce(v_visitor_used, 0),
    'user_used_before', coalesce(v_user_used, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_export_download_quota(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.consume_export_download(text, text, text, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.merge_export_download_usage(text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_export_download_quota(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.consume_export_download(text, text, text, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.merge_export_download_usage(text, text, uuid) TO service_role;

COMMENT ON TABLE public.export_download_usage IS
  'Authoritative free export download counters (not generation / images_generated).';
COMMENT ON TABLE public.export_download_events IS
  'Idempotent ledger of successful export downloads.';
