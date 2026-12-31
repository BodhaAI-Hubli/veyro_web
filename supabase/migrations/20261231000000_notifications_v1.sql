-- 20261231000000_notifications_v1.sql
-- FILE ONLY — Review carefully and apply manually in Supabase SQL Editor.
--
-- Grounded in live Supabase inspection (2026-12-31):
--   - Existing `public.notifications` uses `profile_id` (NOT `recipient_profile_id`),
--     `actor_profile_id`, `type`, `video_id`, `comment_id`.
--   - Existing `notify_on_subscription()` inserts `type = 'subscription'`.
--   - Existing `notify_on_comment()` inserts `type = 'comment'` (or `'reply'`
--     when `parent_id IS NOT NULL`), plus `video_id` and `comment_id`.
--   - Adds `is_hidden`, `channel_id`, `title`, `message`, `target_url`,
--     `is_read`, `created_at` safely, plus `public.muted_notification_channels`
--     for "Turn off all from {Channel Name}".
--   - Updates `notify_on_subscription()`, `notify_on_comment()`, `notify_on_like()`,
--     and `notify_subscribers_on_video_publish()` to skip muted channels and
--     dedupe within 24 hours.
--   - No expiring signed URLs are stored; the app resolves actor avatars via
--     `NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL` and video thumbnails fresh on read.

-- =====================================================================
-- 1. Safely extend existing public.notifications table
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_profile_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  type text NOT NULL,
  video_id uuid NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  comment_id uuid NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  channel_id uuid NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  title text NULL,
  message text NULL,
  target_url text NULL,
  is_read boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS actor_profile_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS video_id uuid NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS comment_id uuid NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS channel_id uuid NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS title text NULL,
  ADD COLUMN IF NOT EXISTS message text NULL,
  ADD COLUMN IF NOT EXISTS target_url text NULL,
  ADD COLUMN IF NOT EXISTS is_read boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

-- Validate relative-only target_url and allowed types (NOT VALID so legacy rows never block apply).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.notifications'::regclass
      AND conname = 'notifications_target_url_relative_check'
  ) THEN
    ALTER TABLE public.notifications
      ADD CONSTRAINT notifications_target_url_relative_check
      CHECK (target_url IS NULL OR (target_url LIKE '/%' AND target_url NOT LIKE '//%'))
      NOT VALID;
  END IF;

  ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
  ALTER TABLE public.notifications
    ADD CONSTRAINT notifications_type_check
    CHECK (type IN ('subscription', 'comment', 'reply', 'new_video', 'like', 'channel_update'))
    NOT VALID;
END $$;

-- =====================================================================
-- 2. Muted channels table ("Turn off all from {Channel Name}")
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.muted_notification_channels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel_id uuid NOT NULL REFERENCES public.channels(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (profile_id, channel_id)
);

ALTER TABLE public.muted_notification_channels ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.muted_notification_channels FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.muted_notification_channels TO authenticated;

DROP POLICY IF EXISTS muted_notif_channels_select_own ON public.muted_notification_channels;
CREATE POLICY muted_notif_channels_select_own ON public.muted_notification_channels
  FOR SELECT TO authenticated
  USING (profile_id = public.current_profile_id());

DROP POLICY IF EXISTS muted_notif_channels_insert_own ON public.muted_notification_channels;
CREATE POLICY muted_notif_channels_insert_own ON public.muted_notification_channels
  FOR INSERT TO authenticated
  WITH CHECK (profile_id = public.current_profile_id());

DROP POLICY IF EXISTS muted_notif_channels_delete_own ON public.muted_notification_channels;
CREATE POLICY muted_notif_channels_delete_own ON public.muted_notification_channels
  FOR DELETE TO authenticated
  USING (profile_id = public.current_profile_id());

-- =====================================================================
-- 3. Indexes for fast inbox queries, unread counts & 24h dedupe
-- =====================================================================
DROP INDEX IF EXISTS public.idx_notifications_profile_created;
CREATE INDEX IF NOT EXISTS idx_notifications_profile_visible_created
  ON public.notifications (profile_id, created_at DESC, id DESC)
  WHERE is_hidden = false;

DROP INDEX IF EXISTS public.idx_notifications_profile_unread;
CREATE INDEX IF NOT EXISTS idx_notifications_profile_unread_visible
  ON public.notifications (profile_id, created_at DESC)
  WHERE is_read = false AND is_hidden = false;

CREATE INDEX IF NOT EXISTS idx_notifications_dedupe_lookup
  ON public.notifications (profile_id, actor_profile_id, type, created_at DESC);

-- =====================================================================
-- 4. RLS & minimal column-level grants on public.notifications
-- =====================================================================
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notifications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read, is_hidden) ON public.notifications TO authenticated;

DROP POLICY IF EXISTS notifications_select_own ON public.notifications;
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated
  USING (profile_id = public.current_profile_id());

DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated
  USING (profile_id = public.current_profile_id())
  WITH CHECK (profile_id = public.current_profile_id());

-- =====================================================================
-- 5. Updated triggers (24h dedupe, self-suppression, mute check & metadata)
-- =====================================================================

-- 5a. Subscription notifications (`type = 'subscription'`)
CREATE OR REPLACE FUNCTION public.notify_on_subscription()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_owner_profile_id uuid;
  v_channel_handle text;
  v_actor_channel_id uuid;
  v_actor_name text;
BEGIN
  SELECT c.profile_id, c.handle
  INTO v_owner_profile_id, v_channel_handle
  FROM public.channels c
  WHERE c.id = NEW.channel_id;

  IF v_owner_profile_id IS NULL OR v_owner_profile_id = NEW.profile_id THEN
    RETURN NEW;
  END IF;

  SELECT ch.id, COALESCE(NULLIF(trim(ch.channel_name), ''), NULLIF(trim(p.display_name), ''), NULLIF(trim(p.username), ''), 'Someone')
  INTO v_actor_channel_id, v_actor_name
  FROM public.profiles p
  LEFT JOIN public.channels ch ON ch.profile_id = p.id
  WHERE p.id = NEW.profile_id
  LIMIT 1;

  -- Skip if recipient muted the subscribing actor's channel (or target channel)
  IF EXISTS (
    SELECT 1
    FROM public.muted_notification_channels m
    WHERE m.profile_id = v_owner_profile_id
      AND (
        m.channel_id = NEW.channel_id
        OR (v_actor_channel_id IS NOT NULL AND m.channel_id = v_actor_channel_id)
      )
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.notifications n
    WHERE n.profile_id = v_owner_profile_id
      AND n.actor_profile_id = NEW.profile_id
      AND n.type = 'subscription'
      AND n.created_at >= now() - interval '24 hours'
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (
    profile_id,
    actor_profile_id,
    type,
    channel_id,
    title,
    message,
    target_url
  )
  VALUES (
    v_owner_profile_id,
    NEW.profile_id,
    'subscription',
    COALESCE(v_actor_channel_id, NEW.channel_id),
    'New subscriber',
    COALESCE(v_actor_name, 'Someone') || ' subscribed to your channel.',
    CASE
      WHEN v_channel_handle IS NOT NULL AND v_channel_handle <> '' THEN '/channel/' || v_channel_handle
      ELSE '/studio'
    END
  );

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_on_subscription() FROM PUBLIC, anon, authenticated;

-- 5b. Comment / reply notifications (`type = 'comment' | 'reply'`)
CREATE OR REPLACE FUNCTION public.notify_on_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_video_owner_id uuid;
  v_video_title text;
  v_channel_id uuid;
  v_actor_channel_id uuid;
  v_parent_author_id uuid;
  v_recipient_id uuid;
  v_type text;
  v_snippet text;
BEGIN
  SELECT v.profile_id, v.title, v.channel_id
  INTO v_video_owner_id, v_video_title, v_channel_id
  FROM public.videos v
  WHERE v.id = NEW.video_id;

  IF NEW.parent_id IS NOT NULL THEN
    SELECT c.profile_id INTO v_parent_author_id
    FROM public.comments c
    WHERE c.id = NEW.parent_id;

    v_recipient_id := v_parent_author_id;
    v_type := 'reply';
  ELSE
    v_recipient_id := v_video_owner_id;
    v_type := 'comment';
  END IF;

  IF v_recipient_id IS NULL OR v_recipient_id = NEW.profile_id THEN
    RETURN NEW;
  END IF;

  SELECT ch.id INTO v_actor_channel_id
  FROM public.channels ch
  WHERE ch.profile_id = NEW.profile_id
  LIMIT 1;

  IF EXISTS (
    SELECT 1
    FROM public.muted_notification_channels m
    WHERE m.profile_id = v_recipient_id
      AND (
        (v_channel_id IS NOT NULL AND m.channel_id = v_channel_id)
        OR (v_actor_channel_id IS NOT NULL AND m.channel_id = v_actor_channel_id)
      )
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.notifications n
    WHERE n.profile_id = v_recipient_id
      AND n.actor_profile_id = NEW.profile_id
      AND n.type = v_type
      AND n.video_id = NEW.video_id
      AND n.created_at >= now() - interval '24 hours'
  ) THEN
    RETURN NEW;
  END IF;

  v_snippet := left(trim(COALESCE(NEW.body, '')), 120);

  INSERT INTO public.notifications (
    profile_id,
    actor_profile_id,
    type,
    video_id,
    comment_id,
    channel_id,
    title,
    message,
    target_url
  )
  VALUES (
    v_recipient_id,
    NEW.profile_id,
    v_type,
    NEW.video_id,
    NEW.id,
    COALESCE(v_actor_channel_id, v_channel_id),
    CASE WHEN v_type = 'reply' THEN 'New reply' ELSE 'New comment' END,
    CASE
      WHEN v_type = 'reply' THEN 'replied: "' || v_snippet || '"'
      ELSE 'commented on "' || left(COALESCE(v_video_title, 'your video'), 80) || '": "' || v_snippet || '"'
    END,
    '/watch/' || NEW.video_id::text
  );

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_on_comment() FROM PUBLIC, anon, authenticated;

-- 5c. Like notifications (`type = 'like'`, value = 1 only, skip self-likes, mute & 24h dedupe)
CREATE OR REPLACE FUNCTION public.notify_on_like()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_video_owner_id uuid;
  v_video_title text;
  v_channel_id uuid;
  v_actor_channel_id uuid;
BEGIN
  IF NEW.value IS DISTINCT FROM 1 THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.value = 1 THEN
    RETURN NEW;
  END IF;

  SELECT v.profile_id, v.title, v.channel_id
  INTO v_video_owner_id, v_video_title, v_channel_id
  FROM public.videos v
  WHERE v.id = NEW.video_id;

  IF v_video_owner_id IS NULL OR v_video_owner_id = NEW.profile_id THEN
    RETURN NEW;
  END IF;

  SELECT ch.id INTO v_actor_channel_id
  FROM public.channels ch
  WHERE ch.profile_id = NEW.profile_id
  LIMIT 1;

  IF EXISTS (
    SELECT 1
    FROM public.muted_notification_channels m
    WHERE m.profile_id = v_video_owner_id
      AND (
        (v_channel_id IS NOT NULL AND m.channel_id = v_channel_id)
        OR (v_actor_channel_id IS NOT NULL AND m.channel_id = v_actor_channel_id)
      )
  ) THEN
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.notifications n
    WHERE n.profile_id = v_video_owner_id
      AND n.actor_profile_id = NEW.profile_id
      AND n.type = 'like'
      AND n.video_id = NEW.video_id
      AND n.created_at >= now() - interval '24 hours'
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (
    profile_id,
    actor_profile_id,
    type,
    video_id,
    channel_id,
    title,
    message,
    target_url
  )
  VALUES (
    v_video_owner_id,
    NEW.profile_id,
    'like',
    NEW.video_id,
    COALESCE(v_actor_channel_id, v_channel_id),
    'New like',
    'liked your video "' || left(COALESCE(v_video_title, 'Untitled'), 100) || '"',
    '/watch/' || NEW.video_id::text
  );

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_on_like() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_likes_notify ON public.likes;
CREATE TRIGGER trg_likes_notify
  AFTER INSERT OR UPDATE OF value ON public.likes
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_on_like();

-- =====================================================================
-- 6. SECURITY DEFINER RPCs for read-all & subscriber publish fan-out
-- =====================================================================

-- 6a. Mark all visible unread notifications read for the caller.
CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_count bigint;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.notifications
  SET is_read = true
  WHERE profile_id = v_profile_id
    AND is_read = false
    AND is_hidden = false;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.mark_all_notifications_read() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_all_notifications_read() TO authenticated;

-- 6b. Bulk-notify unmuted subscribers when owning creator publishes a ready public video.
CREATE OR REPLACE FUNCTION public.notify_subscribers_on_video_publish(
  p_video_id uuid
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_video record;
  v_inserted bigint;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  SELECT v.id, v.profile_id, v.channel_id, v.title, v.status, v.visibility, v.is_short
  INTO v_video
  FROM public.videos v
  WHERE v.id = p_video_id;

  IF NOT FOUND OR v_video.profile_id <> v_profile_id THEN
    RAISE EXCEPTION 'Video not found or access denied'
      USING ERRCODE = '42501';
  END IF;

  IF v_video.status <> 'ready' OR v_video.visibility <> 'public' THEN
    RETURN 0;
  END IF;

  INSERT INTO public.notifications (
    profile_id,
    actor_profile_id,
    type,
    video_id,
    channel_id,
    title,
    message,
    target_url
  )
  SELECT
    s.profile_id,
    v_video.profile_id,
    'new_video',
    v_video.id,
    v_video.channel_id,
    CASE WHEN COALESCE(v_video.is_short, false) THEN 'New Short' ELSE 'New upload' END,
    CASE WHEN COALESCE(v_video.is_short, false) THEN 'uploaded a Short: "' ELSE 'uploaded: "' END
      || left(COALESCE(v_video.title, 'Untitled'), 120) || '"',
    CASE WHEN COALESCE(v_video.is_short, false) THEN '/shorts/' || v_video.id::text ELSE '/watch/' || v_video.id::text END
  FROM public.subscriptions s
  WHERE s.channel_id = v_video.channel_id
    AND s.profile_id <> v_video.profile_id
    AND NOT EXISTS (
      SELECT 1
      FROM public.muted_notification_channels m
      WHERE m.profile_id = s.profile_id
        AND m.channel_id = v_video.channel_id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.profile_id = s.profile_id
        AND n.video_id = v_video.id
        AND n.type = 'new_video'
    );

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_subscribers_on_video_publish(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_subscribers_on_video_publish(uuid) TO authenticated;

-- 6c. Bulk-notify unmuted subscribers when the channel owner posts a channel update.
-- Trims/validates message (1..240 chars) and dedupes within 1 hour per
-- (profile_id, channel_id, type = 'channel_update', message).
CREATE OR REPLACE FUNCTION public.notify_subscribers_on_channel_update(
  p_channel_id uuid,
  p_message text
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_profile_id uuid;
  v_channel record;
  v_clean_message text;
  v_inserted bigint;
BEGIN
  v_profile_id := public.current_profile_id();
  IF v_profile_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  v_clean_message := trim(COALESCE(p_message, ''));
  IF char_length(v_clean_message) < 1 OR char_length(v_clean_message) > 240 THEN
    RAISE EXCEPTION 'Channel update message must be between 1 and 240 characters'
      USING ERRCODE = '22023';
  END IF;

  SELECT c.id, c.profile_id, c.channel_name, c.handle
  INTO v_channel
  FROM public.channels c
  WHERE c.id = p_channel_id;

  IF NOT FOUND OR v_channel.profile_id <> v_profile_id THEN
    RAISE EXCEPTION 'Channel not found or access denied'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.notifications (
    profile_id,
    actor_profile_id,
    type,
    channel_id,
    title,
    message,
    target_url
  )
  SELECT
    s.profile_id,
    v_channel.profile_id,
    'channel_update',
    v_channel.id,
    'Channel update',
    v_clean_message,
    CASE
      WHEN v_channel.handle IS NOT NULL AND v_channel.handle <> '' THEN '/channel/' || v_channel.handle
      ELSE '/'
    END
  FROM public.subscriptions s
  WHERE s.channel_id = v_channel.id
    AND s.profile_id <> v_channel.profile_id
    AND NOT EXISTS (
      SELECT 1
      FROM public.muted_notification_channels m
      WHERE m.profile_id = s.profile_id
        AND m.channel_id = v_channel.id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.profile_id = s.profile_id
        AND n.channel_id = v_channel.id
        AND n.type = 'channel_update'
        AND n.message = v_clean_message
        AND n.created_at >= now() - interval '1 hour'
    );

  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  RETURN v_inserted;
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_subscribers_on_channel_update(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_subscribers_on_channel_update(uuid, text) TO authenticated;

-- =====================================================================
-- VERIFICATION QUERIES (run manually after applying)
-- =====================================================================
-- SELECT grantee, privilege_type, column_name
-- FROM information_schema.column_privileges
-- WHERE table_schema = 'public' AND table_name = 'notifications'
--   AND grantee IN ('anon', 'authenticated')
-- ORDER BY grantee, privilege_type, column_name;
--
-- SELECT policyname, cmd, roles
-- FROM pg_policies
-- WHERE schemaname = 'public'
--   AND tablename IN ('notifications', 'muted_notification_channels')
-- ORDER BY tablename, policyname;
--
-- SELECT tgname, tgrelid::regclass
-- FROM pg_trigger
-- WHERE NOT tgisinternal
--   AND tgname IN ('trg_likes_notify');

-- =====================================================================
-- COMMENTED ROLLBACK BLOCK (undo manually if ever needed)
-- =====================================================================
/*
DROP FUNCTION IF EXISTS public.notify_subscribers_on_channel_update(uuid, text);
DROP FUNCTION IF EXISTS public.notify_subscribers_on_video_publish(uuid);
DROP FUNCTION IF EXISTS public.mark_all_notifications_read();

DROP TRIGGER IF EXISTS trg_likes_notify ON public.likes;
DROP FUNCTION IF EXISTS public.notify_on_like();

DROP POLICY IF EXISTS notifications_update_own ON public.notifications;
DROP POLICY IF EXISTS notifications_select_own ON public.notifications;

DROP INDEX IF EXISTS public.idx_notifications_dedupe_lookup;
DROP INDEX IF EXISTS public.idx_notifications_profile_unread_visible;
DROP INDEX IF EXISTS public.idx_notifications_profile_visible_created;

DROP TABLE IF EXISTS public.muted_notification_channels;

ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE public.notifications DROP CONSTRAINT IF EXISTS notifications_target_url_relative_check;
ALTER TABLE public.notifications DROP COLUMN IF EXISTS is_hidden;
*/
