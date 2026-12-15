-- 20261212000001_views_and_likes.sql
-- Additive migration (FILE ONLY — review and apply manually in Supabase):
--   Live schema confirmed:
--     - public.videos: view_count, like_count, comment_count are bigint NOT NULL DEFAULT 0
--     - public.likes: id, profile_id, video_id, value (smallint NOT NULL CHECK (value IN (1, -1))),
--       created_at, UNIQUE (profile_id, video_id) (likes_profile_video_unique)
--     - public.video_views: id, video_id, profile_id (nullable), session_id (text NOT NULL),
--       created_at, viewer_hash (text nullable), UNIQUE (video_id, session_id)
--     - public.guard_video_counters: already blocks anon/authenticated at pg_trigger_depth() <= 1
--       and allows SECURITY DEFINER triggers/functions.

-- Drop prior versions cleanly in case return column types changed (integer -> bigint)
DROP FUNCTION IF EXISTS public.toggle_video_like(uuid);
DROP FUNCTION IF EXISTS public.record_video_view(uuid, text);

-- =====================================================================
-- 1. Ensure unique (profile_id, video_id) on public.likes (drop duplicate if earlier draft created one)
-- =====================================================================
ALTER TABLE public.likes
  DROP CONSTRAINT IF EXISTS likes_video_profile_unique;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.likes'::regclass
      AND contype = 'u'
      AND pg_get_constraintdef(oid) ~* '\(profile_id,\s*video_id\)|\(video_id,\s*profile_id\)'
  ) THEN
    ALTER TABLE public.likes
      ADD CONSTRAINT likes_profile_video_unique UNIQUE (profile_id, video_id);
  END IF;
END $$;

-- =====================================================================
-- 2. Sync videos.like_count atomically for positive likes (value = 1)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.sync_video_like_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.value = 1 THEN
      UPDATE public.videos
      SET like_count = COALESCE(like_count, 0) + 1
      WHERE id = NEW.video_id;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.value = 1 THEN
      UPDATE public.videos
      SET like_count = GREATEST(0, COALESCE(like_count, 0) - 1)
      WHERE id = OLD.video_id;
    END IF;
    RETURN OLD;
  ELSIF TG_OP = 'UPDATE' THEN
    IF OLD.value IS DISTINCT FROM NEW.value THEN
      IF OLD.value = 1 AND NEW.value <> 1 THEN
        UPDATE public.videos
        SET like_count = GREATEST(0, COALESCE(like_count, 0) - 1)
        WHERE id = NEW.video_id;
      ELSIF OLD.value <> 1 AND NEW.value = 1 THEN
        UPDATE public.videos
        SET like_count = COALESCE(like_count, 0) + 1
        WHERE id = NEW.video_id;
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$function$;

DROP TRIGGER IF EXISTS trg_likes_sync_video_count ON public.likes;
CREATE TRIGGER trg_likes_sync_video_count
  AFTER INSERT OR UPDATE OF value OR DELETE ON public.likes
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_video_like_count();

-- =====================================================================
-- 3. Authenticated like toggle RPC (sets value = 1::smallint, returns bigint count)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.toggle_video_like(p_video_id uuid)
RETURNS TABLE(liked boolean, like_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_video record;
  v_existing_value smallint;
  v_new_count bigint;
BEGIN
  v_profile_id := public.current_profile_id();

  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT v.id, v.profile_id, v.status, v.visibility
  INTO v_video
  FROM public.videos v
  WHERE v.id = p_video_id;

  IF NOT FOUND
     OR v_video.status <> 'ready'
     OR (v_video.visibility = 'private' AND v_video.profile_id <> v_profile_id) THEN
    RAISE EXCEPTION 'Video not found or unavailable'
      USING ERRCODE = 'P0002';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtext('like:' || p_video_id::text || ':' || v_profile_id::text)
  );

  SELECT l.value
  INTO v_existing_value
  FROM public.likes l
  WHERE l.video_id = p_video_id
    AND l.profile_id = v_profile_id;

  IF v_existing_value = 1 THEN
    DELETE FROM public.likes l
    WHERE l.video_id = p_video_id
      AND l.profile_id = v_profile_id;

    SELECT COALESCE(v.like_count, 0)::bigint
    INTO v_new_count
    FROM public.videos v
    WHERE v.id = p_video_id;

    RETURN QUERY SELECT false, v_new_count;
  ELSE
    INSERT INTO public.likes (video_id, profile_id, value)
    VALUES (p_video_id, v_profile_id, 1::smallint)
    ON CONFLICT (profile_id, video_id)
    DO UPDATE SET value = 1::smallint;

    SELECT COALESCE(v.like_count, 0)::bigint
    INTO v_new_count
    FROM public.videos v
    WHERE v.id = p_video_id;

    RETURN QUERY SELECT true, v_new_count;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.toggle_video_like(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_video_like(uuid) TO authenticated, service_role;

-- =====================================================================
-- 4. Tighten likes RLS & table grants
-- =====================================================================
REVOKE SELECT ON public.likes FROM anon;
REVOKE UPDATE ON public.likes FROM authenticated;
DROP POLICY IF EXISTS likes_update_own ON public.likes;
DROP POLICY IF EXISTS likes_insert_own ON public.likes;

CREATE POLICY likes_insert_own ON public.likes
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND value = 1
    AND EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.id = likes.video_id
        AND v.status = 'ready'
        AND (
          v.visibility IN ('public', 'unlisted')
          OR v.profile_id = public.current_profile_id()
        )
    )
  );

-- =====================================================================
-- 5. Video views indexes & deduplicated RPC (populates NOT NULL session_id, returns bigint)
-- =====================================================================
ALTER TABLE public.video_views
  ADD COLUMN IF NOT EXISTS viewer_hash text,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS idx_video_views_profile_window
  ON public.video_views (video_id, profile_id, created_at DESC)
  WHERE profile_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_video_views_anon_window
  ON public.video_views (video_id, viewer_hash, created_at DESC)
  WHERE profile_id IS NULL AND viewer_hash IS NOT NULL;

CREATE OR REPLACE FUNCTION public.record_video_view(
  p_video_id uuid,
  p_viewer_hash text
)
RETURNS TABLE(counted boolean, view_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_video record;
  v_lock_key text;
  v_already_viewed boolean;
  v_session_id text;
  v_new_count bigint;
BEGIN
  v_profile_id := public.current_profile_id();

  IF v_profile_id IS NULL
     AND (p_viewer_hash IS NULL OR p_viewer_hash !~ '^[0-9a-f]{64}$') THEN
    RAISE EXCEPTION 'Invalid viewer token'
      USING ERRCODE = '22023';
  END IF;

  SELECT v.id, v.profile_id, v.status, v.visibility, v.view_count
  INTO v_video
  FROM public.videos v
  WHERE v.id = p_video_id;

  IF NOT FOUND
     OR v_video.status <> 'ready'
     OR (v_video.visibility = 'private' AND v_profile_id IS DISTINCT FROM v_video.profile_id) THEN
    RETURN QUERY SELECT false, 0::bigint;
    RETURN;
  END IF;

  -- Never count the owner's own views
  IF v_profile_id IS NOT NULL AND v_profile_id = v_video.profile_id THEN
    RETURN QUERY SELECT false, COALESCE(v_video.view_count, 0)::bigint;
    RETURN;
  END IF;

  v_lock_key := 'view:' || p_video_id::text || ':' || COALESCE(v_profile_id::text, p_viewer_hash);
  PERFORM pg_advisory_xact_lock(hashtext(v_lock_key));

  SELECT EXISTS (
    SELECT 1
    FROM public.video_views vv
    WHERE vv.video_id = p_video_id
      AND vv.created_at > now() - interval '24 hours'
      AND (
        (v_profile_id IS NOT NULL AND vv.profile_id = v_profile_id)
        OR (
          v_profile_id IS NULL
          AND vv.profile_id IS NULL
          AND vv.viewer_hash = p_viewer_hash
        )
      )
  ) INTO v_already_viewed;

  IF v_already_viewed THEN
    RETURN QUERY SELECT false, COALESCE(v_video.view_count, 0)::bigint;
    RETURN;
  END IF;

  -- Satisfies session_id NOT NULL + UNIQUE (video_id, session_id) across rolling 24h windows
  v_session_id := COALESCE('p:' || v_profile_id::text, 'h:' || p_viewer_hash) || ':' || gen_random_uuid()::text;

  INSERT INTO public.video_views (video_id, profile_id, session_id, viewer_hash)
  VALUES (
    p_video_id,
    v_profile_id,
    v_session_id,
    CASE WHEN v_profile_id IS NULL THEN p_viewer_hash ELSE NULL END
  );

  UPDATE public.videos v
  SET view_count = COALESCE(v.view_count, 0) + 1
  WHERE v.id = p_video_id
  RETURNING COALESCE(v.view_count, 0)::bigint INTO v_new_count;

  RETURN QUERY SELECT true, v_new_count;
END;
$function$;

REVOKE ALL ON public.video_views FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.record_video_view(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_video_view(uuid, text) TO anon, authenticated, service_role;
