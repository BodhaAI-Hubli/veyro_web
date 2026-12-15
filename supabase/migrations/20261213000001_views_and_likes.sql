-- 20261213000001_views_and_likes.sql
-- Additive & corrective migration (FILE ONLY — review and apply manually in Supabase).
-- Confirmed live facts:
--   - public.likes has existing trigger trg_likes_maintain_video_count -> maintain_video_like_count
--     plus duplicate trg_likes_sync_video_count -> sync_video_like_count (causing 2x like_count).
--   - public.video_views has table privileges only for postgres and service_role
--     (no anon/authenticated INSERT grant), and single trigger maintain_video_view_count.
--   - public.video_views has UNIQUE (video_id, session_id) (video_views_video_session_unique).

-- =====================================================================
-- Part A: Fix double-counted likes & recompute videos.like_count
-- =====================================================================
DROP TRIGGER IF EXISTS trg_likes_sync_video_count ON public.likes;

-- Only drop sync_video_like_count() if no triggers or database objects still reference it
DO $$
DECLARE
  v_fn_oid oid := to_regprocedure('public.sync_video_like_count()');
  v_in_use boolean := false;
BEGIN
  IF v_fn_oid IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1
      FROM pg_trigger t
      WHERE t.tgfoid = v_fn_oid
    )
    OR EXISTS (
      SELECT 1
      FROM pg_depend d
      WHERE d.refobjid = v_fn_oid
        AND d.deptype IN ('n', 'a', 'i')
    )
    INTO v_in_use;

    IF NOT v_in_use THEN
      DROP FUNCTION public.sync_video_like_count();
    END IF;
  END IF;
END $$;

-- Recompute accurate like_count from positive likes (value = 1) for every video
UPDATE public.videos v
SET like_count = COALESCE((
  SELECT count(*)::bigint
  FROM public.likes l
  WHERE l.video_id = v.id
    AND l.value = 1
), 0);

-- =====================================================================
-- Part B: View recording RPC (keep video_views table locked to postgres/service_role)
-- =====================================================================
DROP FUNCTION IF EXISTS public.record_video_view(uuid, text, text);

CREATE OR REPLACE FUNCTION public.record_video_view(
  p_video_id uuid,
  p_session_id text,
  p_viewer_hash text
)
RETURNS TABLE(counted boolean, new_view_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_video record;
  v_clean_session_id text;
  v_inserted_id uuid;
  v_updated_count bigint;
BEGIN
  v_clean_session_id := trim(COALESCE(p_session_id, ''));
  IF length(v_clean_session_id) < 16 OR length(v_clean_session_id) > 128 THEN
    RAISE EXCEPTION 'Invalid session identifier'
      USING ERRCODE = '22023';
  END IF;

  IF p_viewer_hash IS NULL OR p_viewer_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Invalid viewer hash'
      USING ERRCODE = '22023';
  END IF;

  SELECT v.id, v.profile_id, v.status, v.visibility, v.view_count
  INTO v_video
  FROM public.videos v
  WHERE v.id = p_video_id;

  IF NOT FOUND
     OR v_video.status <> 'ready'
     OR v_video.visibility NOT IN ('public', 'unlisted') THEN
    RETURN QUERY SELECT false, 0::bigint;
    RETURN;
  END IF;

  -- Null for anonymous viewers; resolved from Clerk JWT sub for signed-in callers
  v_profile_id := public.current_profile_id();

  -- Never count the video owner's own views
  IF v_profile_id IS NOT NULL AND v_profile_id = v_video.profile_id THEN
    RETURN QUERY SELECT false, COALESCE(v_video.view_count, 0)::bigint;
    RETURN;
  END IF;

  -- Rely on maintain_video_view_count trigger on INSERT; conflict skips duplicate daily views
  INSERT INTO public.video_views (video_id, profile_id, session_id, viewer_hash)
  VALUES (p_video_id, v_profile_id, v_clean_session_id, p_viewer_hash)
  ON CONFLICT (video_id, session_id) DO NOTHING
  RETURNING id INTO v_inserted_id;

  IF v_inserted_id IS NOT NULL THEN
    SELECT COALESCE(v.view_count, 0)::bigint
    INTO v_updated_count
    FROM public.videos v
    WHERE v.id = p_video_id;

    RETURN QUERY SELECT true, v_updated_count;
  ELSE
    RETURN QUERY SELECT false, COALESCE(v_video.view_count, 0)::bigint;
  END IF;
END;
$function$;

-- Keep video_views table privileges strictly limited to postgres and service_role
REVOKE ALL ON FUNCTION public.record_video_view(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_video_view(uuid, text, text) TO anon, authenticated, service_role;
