-- Privacy-conscious active session presence (homepage live activity).
-- Stores only opaque hashed session keys + last_seen. No photos, fingerprints, or PII.

CREATE TABLE IF NOT EXISTS public.presence_sessions (
  session_key text PRIMARY KEY,
  last_seen timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS presence_sessions_last_seen_idx
  ON public.presence_sessions (last_seen DESC);

ALTER TABLE public.presence_sessions ENABLE ROW LEVEL SECURITY;

-- No direct client table access — use SECURITY DEFINER RPCs only.
REVOKE ALL ON public.presence_sessions FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.presence_heartbeat(p_session_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_session_key IS NULL OR char_length(p_session_key) < 32 OR char_length(p_session_key) > 128 THEN
    RAISE EXCEPTION 'invalid session key';
  END IF;

  -- Only hex-like opaque keys (sha256 hex)
  IF p_session_key !~ '^[a-f0-9]{32,128}$' THEN
    RAISE EXCEPTION 'invalid session key format';
  END IF;

  INSERT INTO public.presence_sessions (session_key, last_seen)
  VALUES (p_session_key, now())
  ON CONFLICT (session_key)
  DO UPDATE SET last_seen = EXCLUDED.last_seen;

  -- Expire abandoned sessions (older than 3 minutes)
  DELETE FROM public.presence_sessions
  WHERE last_seen < now() - interval '3 minutes';
END;
$$;

CREATE OR REPLACE FUNCTION public.presence_active_count()
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT count(*)::integer
  FROM public.presence_sessions
  WHERE last_seen >= now() - interval '150 seconds';
$$;

REVOKE ALL ON FUNCTION public.presence_heartbeat(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.presence_active_count() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.presence_heartbeat(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.presence_active_count() TO anon, authenticated;

COMMENT ON TABLE public.presence_sessions IS
  'Ephemeral anonymous presence heartbeats. Opaque session_key only; auto-expired.';
