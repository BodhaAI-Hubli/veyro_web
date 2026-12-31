-- 20261229000000_channel_and_studio_v2.sql
-- FILE ONLY — Review carefully and apply manually in Supabase SQL Editor.
--
-- Grounded in live schema check (2026-12-29):
--   - `20261228000000_hubli_dharwad_local_first.sql` is ALREADY applied on live.
--   - `@creator` currently has legacy Supabase Storage URLs in `avatar_url` and
--     `banner_url`. App reads keep legacy URLs as fallback when `*_storage_key`
--     is NULL, while new client writes to `avatar_url`/`banner_url` are revoked.
--   - `public.comments` on live is MISSING `comments_select_video_owner` and
--     still has `comments_update_own` — both are fixed here so `/studio/comments`
--     can moderate comments even when `comments_enabled = false`.
--   - `video_views.created_at`, `subscriptions.created_at`, `likes.created_at`,
--     `comments.created_at`, and `channels.created_at` are all `timestamptz NOT NULL`.
--   - `idx_comments_video_created` and `idx_videos_channel_ready_public_created`
--     already exist and are reused (no duplicates added).

-- =====================================================================
-- 1. New columns on public.channels
-- =====================================================================
ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS avatar_storage_key text NULL,
  ADD COLUMN IF NOT EXISTS banner_storage_key text NULL,
  ADD COLUMN IF NOT EXISTS featured_video_id uuid NULL
    REFERENCES public.videos(id) ON DELETE SET NULL;

-- =====================================================================
-- 2. CHECK constraints for server-owned channel image storage keys
-- =====================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.channels'::regclass
      AND conname = 'channels_avatar_storage_key_check'
  ) THEN
    ALTER TABLE public.channels
      ADD CONSTRAINT channels_avatar_storage_key_check
      CHECK (
        avatar_storage_key IS NULL
        OR avatar_storage_key ~ '^channel-images/[0-9a-f-]+/avatar/[0-9a-f-]+\.(jpg|png|webp)$'
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.channels'::regclass
      AND conname = 'channels_banner_storage_key_check'
  ) THEN
    ALTER TABLE public.channels
      ADD CONSTRAINT channels_banner_storage_key_check
      CHECK (
        banner_storage_key IS NULL
        OR banner_storage_key ~ '^channel-images/[0-9a-f-]+/banner/[0-9a-f-]+\.(jpg|png|webp)$'
      );
  END IF;
END $$;

-- =====================================================================
-- 3. Trigger enforcing featured_video_id belongs to channel, ready & public
--    Leaves trg_channels_guard_subscriber_count & trg_channels_set_updated_at untouched.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.guard_channel_featured_video()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $function$
BEGIN
  IF NEW.featured_video_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.id = NEW.featured_video_id
        AND v.channel_id = NEW.id
        AND v.status = 'ready'
        AND v.visibility = 'public'
    ) THEN
      RAISE EXCEPTION 'Featured video must be a ready, public video on this channel'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.guard_channel_featured_video() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_channels_guard_featured_video ON public.channels;
CREATE TRIGGER trg_channels_guard_featured_video
  BEFORE INSERT OR UPDATE OF featured_video_id ON public.channels
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_channel_featured_video();

-- =====================================================================
-- 4. Tighten public.channels column grants
--    - Revoke direct client writes to avatar_url / banner_url (no arbitrary external URLs).
--    - Keep avatar_storage_key / banner_storage_key RPC-only (no INSERT/UPDATE grants).
--    - Allow authenticated UPDATE on featured_video_id (guarded by trigger above).
-- =====================================================================
REVOKE INSERT (avatar_url, banner_url), UPDATE (avatar_url, banner_url)
  ON public.channels FROM authenticated;

GRANT UPDATE (featured_video_id) ON public.channels TO authenticated;

-- =====================================================================
-- 5. Fix public.comments policies for Studio owner moderation
-- =====================================================================
DROP POLICY IF EXISTS comments_update_own ON public.comments;
REVOKE UPDATE ON public.comments FROM authenticated;

DROP POLICY IF EXISTS comments_select_video_owner ON public.comments;
CREATE POLICY comments_select_video_owner ON public.comments
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.id = comments.video_id
        AND v.profile_id = public.current_profile_id()
    )
  );

-- Allow video owners to report abusive comments even when comments_enabled = false
-- (non-owners still require comments_enabled = true).
CREATE OR REPLACE FUNCTION public.submit_report(
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_note text DEFAULT ''
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_clean_type text;
  v_clean_reason text;
  v_clean_note text;
  v_video record;
  v_comment record;
  v_video_id uuid;
  v_comment_id uuid;
  v_report_id uuid;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Complete your profile before submitting a report'
      USING ERRCODE = '42501';
  END IF;

  v_clean_type := lower(trim(COALESCE(p_target_type, '')));
  IF v_clean_type NOT IN ('video', 'comment') THEN
    RAISE EXCEPTION 'Invalid report target type'
      USING ERRCODE = '22023';
  END IF;

  v_clean_reason := lower(trim(COALESCE(p_reason, '')));
  IF v_clean_reason NOT IN (
    'spam',
    'harassment',
    'hate',
    'sexual_content',
    'violence',
    'copyright',
    'other'
  ) THEN
    RAISE EXCEPTION 'Invalid report reason'
      USING ERRCODE = '22023';
  END IF;

  v_clean_note := trim(COALESCE(p_note, ''));
  IF char_length(v_clean_note) > 500 THEN
    RAISE EXCEPTION 'Report note must be 500 characters or less'
      USING ERRCODE = '22023';
  END IF;

  IF p_target_id IS NULL THEN
    RAISE EXCEPTION 'Target ID is required'
      USING ERRCODE = '22023';
  END IF;

  IF v_clean_type = 'video' THEN
    SELECT v.id, v.profile_id, v.status, v.visibility
    INTO v_video
    FROM public.videos v
    WHERE v.id = p_target_id;

    IF NOT FOUND OR v_video.status <> 'ready' THEN
      RAISE EXCEPTION 'Target video not found'
        USING ERRCODE = 'P0002';
    END IF;

    IF v_video.profile_id = v_profile_id THEN
      RAISE EXCEPTION 'You cannot report your own video'
        USING ERRCODE = '22023';
    END IF;

    IF v_video.visibility NOT IN ('public', 'unlisted') THEN
      RAISE EXCEPTION 'Target video not found'
        USING ERRCODE = 'P0002';
    END IF;

    v_video_id := v_video.id;
    v_comment_id := NULL;
  ELSE
    SELECT c.id, c.profile_id, c.video_id, v.profile_id AS video_owner_id, v.status, v.visibility, v.comments_enabled
    INTO v_comment
    FROM public.comments c
    JOIN public.videos v ON v.id = c.video_id
    WHERE c.id = p_target_id;

    IF NOT FOUND
       OR v_comment.status <> 'ready'
       OR (
         v_comment.video_owner_id <> v_profile_id
         AND (
           v_comment.visibility NOT IN ('public', 'unlisted')
           OR v_comment.comments_enabled = false
         )
       ) THEN
      RAISE EXCEPTION 'Target comment not found'
        USING ERRCODE = 'P0002';
    END IF;

    IF v_comment.profile_id = v_profile_id THEN
      RAISE EXCEPTION 'You cannot report your own comment'
        USING ERRCODE = '22023';
    END IF;

    v_comment_id := v_comment.id;
    v_video_id := v_comment.video_id;
  END IF;

  INSERT INTO public.reports (
    reporter_profile_id,
    target_type,
    target_id,
    video_id,
    comment_id,
    reason,
    note
  )
  VALUES (
    v_profile_id,
    v_clean_type,
    p_target_id,
    v_video_id,
    v_comment_id,
    v_clean_reason,
    v_clean_note
  )
  RETURNING id INTO v_report_id;

  RETURN v_report_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.submit_report(text, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_report(text, uuid, text, text) TO authenticated, service_role;

-- =====================================================================
-- 6. SECURITY DEFINER RPCs: channel images, dashboard summary & daily analytics
-- =====================================================================

-- 6a. Persist verified B2 channel image key (avatar or banner) & clear legacy URL.
-- Returns the previous storage key (if any) so the server can delete it best-effort.
CREATE OR REPLACE FUNCTION public.set_channel_image(
  p_kind text,
  p_storage_key text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_kind text;
  v_expected_prefix text;
  v_filename text;
  v_previous_key text;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Creator profile not found'
      USING ERRCODE = '42501';
  END IF;

  v_kind := lower(trim(COALESCE(p_kind, '')));
  IF v_kind NOT IN ('avatar', 'banner') THEN
    RAISE EXCEPTION 'Image kind must be avatar or banner'
      USING ERRCODE = '22023';
  END IF;

  v_expected_prefix := 'channel-images/' || v_profile_id::text || '/' || v_kind || '/';
  IF p_storage_key IS NULL OR left(p_storage_key, length(v_expected_prefix)) <> v_expected_prefix THEN
    RAISE EXCEPTION 'Channel image storage key prefix mismatch'
      USING ERRCODE = '42501';
  END IF;

  v_filename := substr(p_storage_key, length(v_expected_prefix) + 1);
  IF v_filename !~ '^[0-9a-f-]+\.(jpg|png|webp)$' THEN
    RAISE EXCEPTION 'Invalid channel image filename'
      USING ERRCODE = '22023';
  END IF;

  IF v_kind = 'avatar' THEN
    SELECT c.avatar_storage_key INTO v_previous_key
    FROM public.channels c
    WHERE c.profile_id = v_profile_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Channel not found'
        USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.channels
    SET avatar_storage_key = p_storage_key,
        avatar_url = NULL,
        updated_at = now()
    WHERE profile_id = v_profile_id;
  ELSE
    SELECT c.banner_storage_key INTO v_previous_key
    FROM public.channels c
    WHERE c.profile_id = v_profile_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Channel not found'
        USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.channels
    SET banner_storage_key = p_storage_key,
        banner_url = NULL,
        updated_at = now()
    WHERE profile_id = v_profile_id;
  END IF;

  RETURN v_previous_key;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_channel_image(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_channel_image(text, text) TO authenticated;

-- 6b. Clear avatar or banner (storage key + legacy URL) and return previous storage key.
CREATE OR REPLACE FUNCTION public.clear_channel_image(p_kind text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_kind text;
  v_previous_key text;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Creator profile not found'
      USING ERRCODE = '42501';
  END IF;

  v_kind := lower(trim(COALESCE(p_kind, '')));
  IF v_kind NOT IN ('avatar', 'banner') THEN
    RAISE EXCEPTION 'Image kind must be avatar or banner'
      USING ERRCODE = '22023';
  END IF;

  IF v_kind = 'avatar' THEN
    SELECT c.avatar_storage_key INTO v_previous_key
    FROM public.channels c
    WHERE c.profile_id = v_profile_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Channel not found'
        USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.channels
    SET avatar_storage_key = NULL,
        avatar_url = NULL,
        updated_at = now()
    WHERE profile_id = v_profile_id;
  ELSE
    SELECT c.banner_storage_key INTO v_previous_key
    FROM public.channels c
    WHERE c.profile_id = v_profile_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Channel not found'
        USING ERRCODE = 'P0002';
    END IF;

    UPDATE public.channels
    SET banner_storage_key = NULL,
        banner_url = NULL,
        updated_at = now()
    WHERE profile_id = v_profile_id;
  END IF;

  RETURN v_previous_key;
END;
$function$;

REVOKE ALL ON FUNCTION public.clear_channel_image(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.clear_channel_image(text) TO authenticated;

-- 6c. Creator-only scalar dashboard summary (current window vs previous window).
-- Never exposes video_views rows or subscriber/viewer identities.
CREATE OR REPLACE FUNCTION public.get_creator_dashboard_summary(
  p_days integer DEFAULT 28
)
RETURNS TABLE(
  current_views bigint,
  prev_views bigint,
  current_subscribers bigint,
  prev_subscribers bigint,
  current_likes bigint,
  prev_likes bigint,
  total_views bigint,
  total_subscribers bigint,
  ready_video_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_channel_id uuid;
  v_days integer;
  v_now timestamptz := now();
  v_current_start timestamptz;
  v_prev_start timestamptz;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RETURN;
  END IF;

  SELECT c.id, COALESCE(c.subscriber_count, 0)::bigint
  INTO v_channel_id, total_subscribers
  FROM public.channels c
  WHERE c.profile_id = v_profile_id
  LIMIT 1;

  IF v_channel_id IS NULL THEN
    RETURN;
  END IF;

  v_days := LEAST(90, GREATEST(7, COALESCE(p_days, 28)));
  v_current_start := v_now - make_interval(days => v_days);
  v_prev_start := v_now - make_interval(days => v_days * 2);

  SELECT
    COUNT(*) FILTER (WHERE vv.created_at >= v_current_start AND vv.created_at < v_now)::bigint,
    COUNT(*) FILTER (WHERE vv.created_at >= v_prev_start AND vv.created_at < v_current_start)::bigint
  INTO current_views, prev_views
  FROM public.video_views vv
  JOIN public.videos v ON v.id = vv.video_id
  WHERE v.profile_id = v_profile_id
    AND vv.created_at >= v_prev_start
    AND vv.created_at < v_now;

  SELECT
    COUNT(*) FILTER (WHERE s.created_at >= v_current_start AND s.created_at < v_now)::bigint,
    COUNT(*) FILTER (WHERE s.created_at >= v_prev_start AND s.created_at < v_current_start)::bigint
  INTO current_subscribers, prev_subscribers
  FROM public.subscriptions s
  WHERE s.channel_id = v_channel_id
    AND s.created_at >= v_prev_start
    AND s.created_at < v_now;

  SELECT
    COUNT(*) FILTER (WHERE l.created_at >= v_current_start AND l.created_at < v_now)::bigint,
    COUNT(*) FILTER (WHERE l.created_at >= v_prev_start AND l.created_at < v_current_start)::bigint
  INTO current_likes, prev_likes
  FROM public.likes l
  JOIN public.videos v ON v.id = l.video_id
  WHERE v.profile_id = v_profile_id
    AND l.value = 1
    AND l.created_at >= v_prev_start
    AND l.created_at < v_now;

  SELECT
    COALESCE(SUM(v.view_count), 0)::bigint,
    COUNT(*) FILTER (WHERE v.status = 'ready')::bigint
  INTO total_views, ready_video_count
  FROM public.videos v
  WHERE v.profile_id = v_profile_id;

  current_views := COALESCE(current_views, 0);
  prev_views := COALESCE(prev_views, 0);
  current_subscribers := COALESCE(current_subscribers, 0);
  prev_subscribers := COALESCE(prev_subscribers, 0);
  current_likes := COALESCE(current_likes, 0);
  prev_likes := COALESCE(prev_likes, 0);
  total_views := COALESCE(total_views, 0);
  total_subscribers := COALESCE(total_subscribers, 0);
  ready_video_count := COALESCE(ready_video_count, 0);

  RETURN NEXT;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_creator_dashboard_summary(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_creator_dashboard_summary(integer) TO authenticated;

-- 6d. Creator-only daily analytics counts (Asia/Kolkata day buckets).
-- Strictly aggregates counts only — never exposes session_id, viewer_hash, or subscriber IDs.
CREATE OR REPLACE FUNCTION public.get_creator_daily_analytics(
  p_days integer DEFAULT 28
)
RETURNS TABLE(
  day date,
  views bigint,
  new_subscribers bigint,
  likes bigint,
  comments bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_channel_id uuid;
  v_days integer;
  v_end_day date;
  v_start_day date;
  v_start_ts timestamptz;
  v_end_ts timestamptz;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RETURN;
  END IF;

  SELECT c.id INTO v_channel_id
  FROM public.channels c
  WHERE c.profile_id = v_profile_id
  LIMIT 1;

  IF v_channel_id IS NULL THEN
    RETURN;
  END IF;

  IF p_days IN (7, 28, 90) THEN
    v_days := p_days;
  ELSE
    v_days := 28;
  END IF;

  v_end_day := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_start_day := v_end_day - (v_days - 1);
  v_start_ts := (v_start_day::timestamp AT TIME ZONE 'Asia/Kolkata');
  v_end_ts := ((v_end_day + 1)::timestamp AT TIME ZONE 'Asia/Kolkata');

  RETURN QUERY
  WITH days AS (
    SELECT generate_series(v_start_day, v_end_day, interval '1 day')::date AS d
  ),
  v_counts AS (
    SELECT (vv.created_at AT TIME ZONE 'Asia/Kolkata')::date AS d, COUNT(*)::bigint AS cnt
    FROM public.video_views vv
    JOIN public.videos v ON v.id = vv.video_id
    WHERE v.profile_id = v_profile_id
      AND vv.created_at >= v_start_ts
      AND vv.created_at < v_end_ts
    GROUP BY 1
  ),
  s_counts AS (
    SELECT (s.created_at AT TIME ZONE 'Asia/Kolkata')::date AS d, COUNT(*)::bigint AS cnt
    FROM public.subscriptions s
    WHERE s.channel_id = v_channel_id
      AND s.created_at >= v_start_ts
      AND s.created_at < v_end_ts
    GROUP BY 1
  ),
  l_counts AS (
    SELECT (l.created_at AT TIME ZONE 'Asia/Kolkata')::date AS d, COUNT(*)::bigint AS cnt
    FROM public.likes l
    JOIN public.videos v ON v.id = l.video_id
    WHERE v.profile_id = v_profile_id
      AND l.value = 1
      AND l.created_at >= v_start_ts
      AND l.created_at < v_end_ts
    GROUP BY 1
  ),
  c_counts AS (
    SELECT (c.created_at AT TIME ZONE 'Asia/Kolkata')::date AS d, COUNT(*)::bigint AS cnt
    FROM public.comments c
    JOIN public.videos v ON v.id = c.video_id
    WHERE v.profile_id = v_profile_id
      AND c.created_at >= v_start_ts
      AND c.created_at < v_end_ts
    GROUP BY 1
  )
  SELECT
    days.d AS day,
    COALESCE(v_counts.cnt, 0)::bigint AS views,
    COALESCE(s_counts.cnt, 0)::bigint AS new_subscribers,
    COALESCE(l_counts.cnt, 0)::bigint AS likes,
    COALESCE(c_counts.cnt, 0)::bigint AS comments
  FROM days
  LEFT JOIN v_counts ON v_counts.d = days.d
  LEFT JOIN s_counts ON s_counts.d = days.d
  LEFT JOIN l_counts ON l_counts.d = days.d
  LEFT JOIN c_counts ON c_counts.d = days.d
  ORDER BY days.d ASC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_creator_daily_analytics(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_creator_daily_analytics(integer) TO authenticated;

-- =====================================================================
-- 7. Partial & analytics indexes (skipping indexes that already exist)
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_videos_channel_public_views
  ON public.videos (channel_id, view_count DESC)
  WHERE status = 'ready' AND visibility = 'public' AND is_short = false;

CREATE INDEX IF NOT EXISTS idx_videos_channel_public_shorts
  ON public.videos (channel_id, created_at DESC)
  WHERE status = 'ready' AND visibility = 'public' AND is_short = true;

CREATE INDEX IF NOT EXISTS idx_video_views_video_created
  ON public.video_views (video_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_subscriptions_channel_created
  ON public.subscriptions (channel_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_likes_video_created
  ON public.likes (video_id, created_at DESC)
  WHERE value = 1;

-- =====================================================================
-- VERIFICATION QUERIES (run manually after applying)
-- =====================================================================
-- SELECT grantee, privilege_type, column_name
-- FROM information_schema.column_privileges
-- WHERE table_schema = 'public' AND table_name = 'channels'
--   AND grantee IN ('anon', 'authenticated')
-- ORDER BY grantee, privilege_type, column_name;
--
-- SELECT policyname, cmd, roles, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'public' AND tablename = 'comments'
-- ORDER BY policyname;
--
-- SELECT conname, contype, confdeltype, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid = 'public.comments'::regclass
-- ORDER BY conname;
--
-- SELECT grantee, privilege_type
-- FROM information_schema.role_table_grants
-- WHERE table_schema = 'public' AND table_name = 'comments'
--   AND grantee IN ('anon', 'authenticated')
-- ORDER BY grantee, privilege_type;
--
-- =====================================================================
-- COMMENTED ROLLED-BACK TEST BLOCK (replace placeholders before running)
-- =====================================================================
/*
BEGIN;
  -- Impersonate a signed-in creator with Clerk sub = '<clerk_user_id>'
  SET LOCAL ROLE authenticated;
  SELECT set_config(
    'request.jwt.claims',
    json_build_object('sub', '<clerk_user_id>', 'role', 'authenticated')::text,
    true
  );

  -- 1. Should FAIL (42501): direct client write to avatar_url / banner_url revoked
  -- UPDATE public.channels SET avatar_url = 'https://evil.example/a.png' WHERE id = '<channel_id>';

  -- 2. Should FAIL (42501): storage key prefix mismatch for another profile
  -- SELECT public.set_channel_image('avatar', 'channel-images/00000000-0000-0000-0000-000000000000/avatar/11111111-1111-4111-8111-111111111111.webp');

  -- 3. Should SUCCEED: valid own prefix key
  SELECT public.set_channel_image(
    'avatar',
    'channel-images/<profile_id>/avatar/11111111-1111-4111-8111-111111111111.webp'
  );

  -- 4. Should FAIL (23514): featured_video_id pointing to another channel or non-public video
  -- UPDATE public.channels SET featured_video_id = '<other_channel_or_private_video_id>' WHERE id = '<channel_id>';

  -- 5. Should SUCCEED: featured_video_id pointing to own ready public video
  UPDATE public.channels SET featured_video_id = '<own_ready_public_video_id>' WHERE id = '<channel_id>';

  -- 6. Should SUCCEED: creator reads summary & daily analytics counts only
  SELECT * FROM public.get_creator_dashboard_summary(28);
  SELECT * FROM public.get_creator_daily_analytics(7);

  -- 7. Should SUCCEED: video owner sees comments even when comments_enabled = false
  SELECT count(*) FROM public.comments WHERE video_id = '<own_comments_disabled_video_id>';

  -- 8. Should FAIL (42501): UPDATE on public.comments revoked from authenticated
  -- UPDATE public.comments SET body = 'edited' WHERE id = '<comment_id>';

  -- 9. Should SUCCEED: video owner may report another user's abusive comment even when comments_enabled = false
  -- SELECT public.submit_report('comment', '<other_user_comment_id_on_disabled_video>', 'harassment', 'test');
ROLLBACK;
*/
--
-- SELECT proname, pg_get_function_identity_arguments(oid) AS args
-- FROM pg_proc
-- WHERE pronamespace = 'public'::regnamespace
--   AND proname IN (
--     'set_channel_image',
--     'clear_channel_image',
--     'get_creator_dashboard_summary',
--     'get_creator_daily_analytics',
--     'guard_channel_featured_video'
--   )
-- ORDER BY proname;

-- =====================================================================
-- COMMENTED ROLLBACK BLOCK (undo manually if ever needed)
-- =====================================================================
/*
DROP INDEX IF EXISTS public.idx_likes_video_created;
DROP INDEX IF EXISTS public.idx_subscriptions_channel_created;
DROP INDEX IF EXISTS public.idx_video_views_video_created;
DROP INDEX IF EXISTS public.idx_videos_channel_public_shorts;
DROP INDEX IF EXISTS public.idx_videos_channel_public_views;

DROP FUNCTION IF EXISTS public.get_creator_daily_analytics(integer);
DROP FUNCTION IF EXISTS public.get_creator_dashboard_summary(integer);
DROP FUNCTION IF EXISTS public.clear_channel_image(text);
DROP FUNCTION IF EXISTS public.set_channel_image(text, text);

DROP POLICY IF EXISTS comments_select_video_owner ON public.comments;

REVOKE UPDATE (featured_video_id) ON public.channels FROM authenticated;
GRANT INSERT (avatar_url, banner_url), UPDATE (avatar_url, banner_url)
  ON public.channels TO authenticated;

DROP TRIGGER IF EXISTS trg_channels_guard_featured_video ON public.channels;
DROP FUNCTION IF EXISTS public.guard_channel_featured_video();

ALTER TABLE public.channels DROP CONSTRAINT IF EXISTS channels_banner_storage_key_check;
ALTER TABLE public.channels DROP CONSTRAINT IF EXISTS channels_avatar_storage_key_check;

ALTER TABLE public.channels DROP COLUMN IF EXISTS featured_video_id;
ALTER TABLE public.channels DROP COLUMN IF EXISTS banner_storage_key;
ALTER TABLE public.channels DROP COLUMN IF EXISTS avatar_storage_key;
*/
