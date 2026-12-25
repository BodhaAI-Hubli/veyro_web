-- 20261225000000_batch_a_reactions_library_history.sql
-- Additive migration (FILE ONLY — review and apply manually in Supabase).
-- Safe to apply BEFORE deploying new application code:
--   - Existing likes INSERT (value = 1) and DELETE policies remain intact.
--   - saved_videos and watch_history have no existing app writers.
--   - profiles.watch_history_paused defaults to false (existing onboarding insert unaffected).

-- =====================================================================
-- Section 1: Private Dislikes, set_video_reaction & Studio Dislike Counts
-- =====================================================================
-- Keep existing trg_likes_maintain_video_count -> maintain_video_like_count as the ONLY counter.
-- Do NOT grant UPDATE or add an UPDATE policy on public.likes.

CREATE INDEX IF NOT EXISTS idx_likes_profile_liked_created_at
  ON public.likes (profile_id, created_at DESC)
  WHERE value = 1;

CREATE OR REPLACE FUNCTION public.set_video_reaction(
  p_video_id uuid,
  p_value smallint
)
RETURNS TABLE(reaction smallint, like_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_video record;
  v_like_count bigint;
BEGIN
  IF p_value IS NULL OR p_value NOT IN (1, -1, 0) THEN
    RAISE EXCEPTION 'Invalid reaction value'
      USING ERRCODE = '22023';
  END IF;

  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Complete your profile before reacting to videos'
      USING ERRCODE = '42501';
  END IF;

  -- Inline video lookup (independent of caller RLS so unlisted and own ready videos work).
  SELECT v.id, v.profile_id, v.status, v.visibility
  INTO v_video
  FROM public.videos v
  WHERE v.id = p_video_id;

  IF NOT FOUND
     OR v_video.status <> 'ready'
     OR (v_video.visibility NOT IN ('public', 'unlisted') AND v_video.profile_id <> v_profile_id) THEN
    RAISE EXCEPTION 'Video not found or cannot be reacted to'
      USING ERRCODE = 'P0002';
  END IF;

  IF p_value = 0 THEN
    DELETE FROM public.likes l
    WHERE l.profile_id = v_profile_id
      AND l.video_id = p_video_id;
  ELSE
    INSERT INTO public.likes (profile_id, video_id, value)
    VALUES (v_profile_id, p_video_id, p_value)
    ON CONFLICT (profile_id, video_id)
    DO UPDATE SET value = EXCLUDED.value;
  END IF;

  SELECT COALESCE(v.like_count, 0)::bigint
  INTO v_like_count
  FROM public.videos v
  WHERE v.id = p_video_id;

  RETURN QUERY SELECT p_value, COALESCE(v_like_count, 0::bigint);
END;
$function$;

REVOKE ALL ON FUNCTION public.set_video_reaction(uuid, smallint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_video_reaction(uuid, smallint) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_creator_video_dislike_counts(
  p_video_ids uuid[]
)
RETURNS TABLE(video_id uuid, dislike_count bigint)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_count integer;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RETURN;
  END IF;

  v_count := COALESCE(array_length(p_video_ids, 1), 0);
  IF v_count = 0 THEN
    RETURN;
  END IF;

  IF v_count > 100 THEN
    RAISE EXCEPTION 'Maximum 100 video IDs allowed per request'
      USING ERRCODE = '22023';
  END IF;

  RETURN QUERY
  SELECT v.id AS video_id, count(l.id)::bigint AS dislike_count
  FROM public.videos v
  JOIN public.likes l
    ON l.video_id = v.id
   AND l.value = -1
  WHERE v.id = ANY(p_video_ids[1:100])
    AND v.profile_id = v_profile_id
  GROUP BY v.id;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_creator_video_dislike_counts(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_creator_video_dislike_counts(uuid[]) TO authenticated;

-- =====================================================================
-- Section 2: Save / Watch Later Hardening, Index & 500-Row Cap
-- =====================================================================
REVOKE SELECT ON public.saved_videos FROM anon;
REVOKE UPDATE ON public.saved_videos FROM authenticated;

CREATE INDEX IF NOT EXISTS idx_saved_videos_profile_created_at
  ON public.saved_videos (profile_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.enforce_saved_videos_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_count integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('saved_videos:' || NEW.profile_id::text));

  -- Let unique (profile_id, video_id) handle re-saving an already-saved video cleanly.
  IF EXISTS (
    SELECT 1
    FROM public.saved_videos s
    WHERE s.profile_id = NEW.profile_id
      AND s.video_id = NEW.video_id
  ) THEN
    RETURN NEW;
  END IF;

  SELECT count(*)::integer
  INTO v_count
  FROM public.saved_videos s
  WHERE s.profile_id = NEW.profile_id;

  IF v_count >= 500 THEN
    RAISE EXCEPTION 'Saved videos limit of 500 reached'
      USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_enforce_saved_videos_cap ON public.saved_videos;
CREATE TRIGGER trg_enforce_saved_videos_cap
  BEFORE INSERT ON public.saved_videos
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_saved_videos_cap();

-- =====================================================================
-- Section 3: Watch History Pause Flag, RPC, Check & Privilege Lockdown
-- =====================================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS watch_history_paused boolean NOT NULL DEFAULT false;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.watch_history'::regclass
      AND conname = 'watch_history_progress_seconds_check'
  ) THEN
    ALTER TABLE public.watch_history
      ADD CONSTRAINT watch_history_progress_seconds_check
      CHECK (progress_seconds BETWEEN 0 AND 86400);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.record_watch_progress(
  p_video_id uuid,
  p_progress integer,
  p_duration integer DEFAULT NULL
)
RETURNS TABLE(status text, progress_seconds integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_paused boolean;
  v_video record;
  v_clamped integer;
  v_effective integer;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Complete your profile before recording watch history'
      USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(p.watch_history_paused, false)
  INTO v_paused
  FROM public.profiles p
  WHERE p.id = v_profile_id;

  IF v_paused THEN
    RETURN QUERY SELECT 'paused'::text, 0::integer;
    RETURN;
  END IF;

  SELECT v.id, v.profile_id, v.status, v.visibility
  INTO v_video
  FROM public.videos v
  WHERE v.id = p_video_id;

  IF NOT FOUND
     OR v_video.status <> 'ready'
     OR (v_video.visibility NOT IN ('public', 'unlisted') AND v_video.profile_id <> v_profile_id) THEN
    RAISE EXCEPTION 'Video not found or not watchable'
      USING ERRCODE = 'P0002';
  END IF;

  v_clamped := LEAST(86400, GREATEST(0, COALESCE(p_progress, 0)));

  IF p_duration IS NOT NULL AND p_duration > 0 AND v_clamped::numeric >= (p_duration::numeric * 0.95) THEN
    v_effective := 0;
  ELSE
    v_effective := v_clamped;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('watch_history:' || v_profile_id::text));

  INSERT INTO public.watch_history (profile_id, video_id, progress_seconds, last_watched_at)
  VALUES (v_profile_id, p_video_id, v_effective, now())
  ON CONFLICT (profile_id, video_id)
  DO UPDATE SET
    progress_seconds = EXCLUDED.progress_seconds,
    last_watched_at = now();

  -- Keep at most the 200 most recent history rows per user (no separate trigger needed).
  DELETE FROM public.watch_history wh
  WHERE wh.profile_id = v_profile_id
    AND wh.id NOT IN (
      SELECT keep.id
      FROM public.watch_history keep
      WHERE keep.profile_id = v_profile_id
      ORDER BY keep.last_watched_at DESC, keep.created_at DESC, keep.id DESC
      LIMIT 200
    );

  RETURN QUERY SELECT
    CASE
      WHEN v_effective = 0 AND v_clamped > 0 THEN 'completed'::text
      ELSE 'recorded'::text
    END,
    v_effective;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_watch_progress(uuid, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_watch_progress(uuid, integer, integer) TO authenticated;

-- No direct client writes on watch_history; keep SELECT & DELETE for /history.
REVOKE SELECT ON public.watch_history FROM anon;
REVOKE INSERT, UPDATE ON public.watch_history FROM authenticated;

-- =====================================================================
-- OPTIONAL SECTION U: Unlisted Video RLS Subquery Fix (REMOVABLE)
-- Apply ONLY if unlisted video tests fail due to caller-RLS hiding unlisted videos.
-- Before applying Section U, verify policy names with:
--   SELECT tablename, policyname, cmd FROM pg_policies
--   WHERE schemaname = 'public'
--     AND tablename IN ('likes', 'saved_videos', 'watch_history', 'comments', 'subscriptions');
--
-- Policies updated in Section U:
--   1. public.likes           (INSERT policy)
--   2. public.saved_videos    (INSERT policy)
--   3. public.watch_history   (INSERT policy)
--   4. public.comments        (comments_public_select_visible split into anon + auth, comments_insert_own_visible)
--   5. public.subscriptions   (INSERT policy)
-- (public.reports uses SECURITY DEFINER submit_report and needs no RLS change.)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.is_video_engageable(
  p_video_id uuid,
  p_require_comments_enabled boolean DEFAULT false,
  p_channel_id uuid DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT CASE
    WHEN p_channel_id IS NOT NULL THEN EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.channel_id = p_channel_id
        AND v.status = 'ready'
        AND v.visibility IN ('public', 'unlisted')
    )
    ELSE EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.id = p_video_id
        AND v.status = 'ready'
        AND (
          v.visibility IN ('public', 'unlisted')
          OR v.profile_id = public.current_profile_id()
        )
        AND (NOT p_require_comments_enabled OR v.comments_enabled = true)
    )
  END;
$function$;

REVOKE ALL ON FUNCTION public.is_video_engageable(uuid, boolean, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_video_engageable(uuid, boolean, uuid) TO authenticated;

DO $$
DECLARE v_pol record;
BEGIN
  FOR v_pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'likes' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.likes', v_pol.policyname);
  END LOOP;
END $$;
CREATE POLICY likes_insert_own ON public.likes
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND value = 1
    AND public.is_video_engageable(video_id, false, NULL)
  );

DO $$
DECLARE v_pol record;
BEGIN
  FOR v_pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'saved_videos' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.saved_videos', v_pol.policyname);
  END LOOP;
END $$;
CREATE POLICY saved_videos_insert_own ON public.saved_videos
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND public.is_video_engageable(video_id, false, NULL)
  );

DO $$
DECLARE v_pol record;
BEGIN
  FOR v_pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'watch_history' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.watch_history', v_pol.policyname);
  END LOOP;
END $$;
CREATE POLICY watch_history_insert_own ON public.watch_history
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND public.is_video_engageable(video_id, false, NULL)
  );

DROP POLICY IF EXISTS comments_public_select_visible ON public.comments;
CREATE POLICY comments_anon_select_public ON public.comments
  FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.id = comments.video_id
        AND v.status = 'ready'
        AND v.visibility = 'public'
        AND v.comments_enabled = true
    )
  );
CREATE POLICY comments_auth_select_visible ON public.comments
  FOR SELECT TO authenticated
  USING (public.is_video_engageable(comments.video_id, true, NULL));

DROP POLICY IF EXISTS comments_insert_own_visible ON public.comments;
CREATE POLICY comments_insert_own_visible ON public.comments
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND public.is_video_engageable(comments.video_id, true, NULL)
  );

DO $$
DECLARE v_pol record;
BEGIN
  FOR v_pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'subscriptions' AND cmd = 'INSERT'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.subscriptions', v_pol.policyname);
  END LOOP;
END $$;
CREATE POLICY subscriptions_insert_own ON public.subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND public.is_video_engageable(NULL, false, channel_id)
  );
-- END OPTIONAL SECTION U

-- =====================================================================
-- SQL Verification Test Block (always rolls back cleanly)
-- =====================================================================
BEGIN;
DO $$
DECLARE
  v_sub text := 'test_batch_a_' || replace(gen_random_uuid()::text, '-', '');
  v_profile_id uuid;
  v_channel_id uuid;
  v_video_id uuid;
  v_video_2_id uuid;
  v_like_count bigint;
  v_hist_progress integer;
  v_hist_status text;
  v_deleted boolean;
BEGIN
  INSERT INTO public.profiles (clerk_user_id, username, display_name)
  VALUES (v_sub, 't_' || substr(v_sub, 1, 20), 'Batch A Test')
  RETURNING id INTO v_profile_id;

  INSERT INTO public.channels (profile_id, channel_name, handle)
  VALUES (v_profile_id, 'Test Ch', 'th_' || substr(v_sub, 1, 18))
  RETURNING id INTO v_channel_id;

  INSERT INTO public.videos (
    profile_id, channel_id, title, description, category, language,
    audience, visibility, status, storage_key, original_filename, mime_type, file_size_bytes
  ) VALUES
    (v_profile_id, v_channel_id, 'Reaction Test', '', 'Tech', 'Kannada',
     'not_made_for_kids', 'public', 'ready', 'videos/' || v_profile_id || '/v1.mp4', 'v1.mp4', 'video/mp4', 1024),
    (v_profile_id, v_channel_id, 'History Test', '', 'Tech', 'Kannada',
     'not_made_for_kids', 'public', 'ready', 'videos/' || v_profile_id || '/v2.mp4', 'v2.mp4', 'video/mp4', 1024);

  SELECT id INTO v_video_id FROM public.videos WHERE channel_id = v_channel_id AND title = 'Reaction Test';
  SELECT id INTO v_video_2_id FROM public.videos WHERE channel_id = v_channel_id AND title = 'History Test';

  SET LOCAL ROLE authenticated;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_sub, 'role', 'authenticated')::text, true);

  -- 1) Like -> Dislike -> Like -> Clear Like -> Dislike -> Clear Dislike
  PERFORM * FROM public.set_video_reaction(v_video_id, 1::smallint);
  SELECT like_count INTO v_like_count FROM public.videos WHERE id = v_video_id;
  IF v_like_count <> 1 THEN RAISE EXCEPTION 'Expected like_count=1 after like, got %', v_like_count; END IF;

  PERFORM * FROM public.set_video_reaction(v_video_id, (-1)::smallint);
  SELECT like_count INTO v_like_count FROM public.videos WHERE id = v_video_id;
  IF v_like_count <> 0 THEN RAISE EXCEPTION 'Expected like_count=0 after like->dislike, got %', v_like_count; END IF;

  PERFORM * FROM public.set_video_reaction(v_video_id, 1::smallint);
  SELECT like_count INTO v_like_count FROM public.videos WHERE id = v_video_id;
  IF v_like_count <> 1 THEN RAISE EXCEPTION 'Expected like_count=1 after dislike->like, got %', v_like_count; END IF;

  PERFORM * FROM public.set_video_reaction(v_video_id, 0::smallint);
  SELECT like_count INTO v_like_count FROM public.videos WHERE id = v_video_id;
  IF v_like_count <> 0 THEN RAISE EXCEPTION 'Expected like_count=0 after clear like, got %', v_like_count; END IF;

  PERFORM * FROM public.set_video_reaction(v_video_id, (-1)::smallint);
  PERFORM * FROM public.set_video_reaction(v_video_id, 0::smallint);
  SELECT like_count INTO v_like_count FROM public.videos WHERE id = v_video_id;
  IF v_like_count <> 0 THEN RAISE EXCEPTION 'Expected like_count=0 after clear dislike, got %', v_like_count; END IF;

  -- 2) Video deletion while liked
  PERFORM * FROM public.set_video_reaction(v_video_id, 1::smallint);
  SELECT public.delete_creator_video(v_video_id) INTO v_deleted;
  IF NOT v_deleted THEN RAISE EXCEPTION 'Expected delete_creator_video to succeed'; END IF;

  -- 3) Watch progress + 95% completion reset + pause flag
  SELECT r.status, r.progress_seconds INTO v_hist_status, v_hist_progress
  FROM public.record_watch_progress(v_video_2_id, 45, 100) r;
  IF v_hist_status <> 'recorded' OR v_hist_progress <> 45 THEN
    RAISE EXCEPTION 'Expected recorded 45s, got % / %', v_hist_status, v_hist_progress;
  END IF;

  SELECT r.status, r.progress_seconds INTO v_hist_status, v_hist_progress
  FROM public.record_watch_progress(v_video_2_id, 95, 100) r;
  IF v_hist_status <> 'completed' OR v_hist_progress <> 0 THEN
    RAISE EXCEPTION 'Expected completed 0s at 95%%, got % / %', v_hist_status, v_hist_progress;
  END IF;

  SELECT wh.progress_seconds INTO v_hist_progress
  FROM public.watch_history wh
  WHERE wh.profile_id = v_profile_id AND wh.video_id = v_video_2_id;
  IF v_hist_progress <> 0 THEN
    RAISE EXCEPTION 'Expected stored history row with progress_seconds=0, got %', v_hist_progress;
  END IF;

  UPDATE public.profiles SET watch_history_paused = true WHERE id = v_profile_id;
  SELECT r.status INTO v_hist_status FROM public.record_watch_progress(v_video_2_id, 25, 100) r;
  IF v_hist_status <> 'paused' THEN
    RAISE EXCEPTION 'Expected paused status, got %', v_hist_status;
  END IF;
END $$;
ROLLBACK;

-- =====================================================================
-- Commented ROLLBACK Block (apply only to undo this migration)
-- =====================================================================
-- DROP TRIGGER IF EXISTS trg_enforce_saved_videos_cap ON public.saved_videos;
-- DROP FUNCTION IF EXISTS public.enforce_saved_videos_cap();
-- DROP INDEX IF EXISTS public.idx_saved_videos_profile_created_at;
-- GRANT SELECT ON public.saved_videos TO anon;
-- GRANT UPDATE ON public.saved_videos TO authenticated;
--
-- DROP FUNCTION IF EXISTS public.record_watch_progress(uuid, integer, integer);
-- ALTER TABLE public.watch_history DROP CONSTRAINT IF EXISTS watch_history_progress_seconds_check;
-- GRANT SELECT ON public.watch_history TO anon;
-- GRANT INSERT, UPDATE ON public.watch_history TO authenticated;
-- ALTER TABLE public.profiles DROP COLUMN IF EXISTS watch_history_paused;
--
-- DROP FUNCTION IF EXISTS public.get_creator_video_dislike_counts(uuid[]);
-- DROP FUNCTION IF EXISTS public.set_video_reaction(uuid, smallint);
-- DROP INDEX IF EXISTS public.idx_likes_profile_liked_created_at;
--
-- -- If Optional Section U was applied, restore prior caller-RLS policies and drop helper:
-- -- DROP FUNCTION IF EXISTS public.is_video_engageable(uuid, boolean, uuid);
