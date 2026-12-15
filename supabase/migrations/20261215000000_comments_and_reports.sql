-- 20261215000000_comments_and_reports.sql
-- Additive migration (FILE ONLY — review and apply manually in Supabase).
-- Preserves existing triggers:
--   - public.maintain_video_comment_count (already maintains videos.comment_count; do not add a second counter trigger)
--   - public.notify_on_comment (already notifies video/parent author; do not modify)
--   - public.guard_video_immutable_columns (blocklist of immutable columns; left untouched)

-- =====================================================================
-- Part B (ordered before Part A policies referencing comments_enabled):
-- Add per-video comments toggle and grant owner UPDATE
-- =====================================================================
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS comments_enabled boolean NOT NULL DEFAULT true;

-- SECURITY NOTE: Only grant column-level UPDATE on columns creators are explicitly allowed
-- to edit. Future server-managed or system columns must NOT be added to this GRANT.
GRANT UPDATE (comments_enabled) ON public.videos TO authenticated;

-- =====================================================================
-- Part A: Comments hardening, constraints, paging index & owner visibility
-- =====================================================================
DROP POLICY IF EXISTS comments_update_own ON public.comments;
REVOKE UPDATE ON public.comments FROM authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.comments'::regclass
      AND conname = 'comments_body_length_check'
  ) THEN
    ALTER TABLE public.comments
      ADD CONSTRAINT comments_body_length_check
      CHECK (char_length(btrim(body)) BETWEEN 1 AND 500);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.comments'::regclass
      AND conname = 'comments_top_level_only_check'
  ) THEN
    ALTER TABLE public.comments
      ADD CONSTRAINT comments_top_level_only_check
      CHECK (parent_id IS NULL);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_comments_video_created
  ON public.comments (video_id, created_at DESC, id DESC);

DROP POLICY IF EXISTS comments_public_select_visible ON public.comments;
CREATE POLICY comments_public_select_visible ON public.comments
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.id = comments.video_id
        AND v.status = 'ready'
        AND v.visibility IN ('public', 'unlisted')
        AND v.comments_enabled = true
    )
  );

-- Video owners can still view and moderate existing comments even when comments are turned off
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

DROP POLICY IF EXISTS comments_insert_own_visible ON public.comments;
CREATE POLICY comments_insert_own_visible ON public.comments
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND EXISTS (
      SELECT 1
      FROM public.videos v
      WHERE v.id = comments.video_id
        AND v.status = 'ready'
        AND v.visibility IN ('public', 'unlisted')
        AND v.comments_enabled = true
    )
  );

-- =====================================================================
-- Part C: Write-only reports table & SECURITY DEFINER submit_report RPC
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_profile_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('video', 'comment')),
  target_id uuid NOT NULL,
  video_id uuid NULL REFERENCES public.videos(id) ON DELETE CASCADE,
  comment_id uuid NULL REFERENCES public.comments(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (
    reason IN (
      'spam',
      'harassment',
      'hate',
      'sexual_content',
      'violence',
      'copyright',
      'other'
    )
  ),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'actioned')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reports_reporter_target_unique UNIQUE (reporter_profile_id, target_type, target_id),
  CONSTRAINT reports_target_fk_consistency CHECK (
    (target_type = 'video' AND video_id = target_id AND comment_id IS NULL)
    OR (target_type = 'comment' AND comment_id = target_id AND video_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_reports_status_created
  ON public.reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_reports_target
  ON public.reports (target_type, target_id);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.reports FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reports TO postgres, service_role;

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
    SELECT c.id, c.profile_id, c.video_id, v.status, v.visibility, v.comments_enabled
    INTO v_comment
    FROM public.comments c
    JOIN public.videos v ON v.id = c.video_id
    WHERE c.id = p_target_id;

    IF NOT FOUND
       OR v_comment.status <> 'ready'
       OR v_comment.visibility NOT IN ('public', 'unlisted')
       OR v_comment.comments_enabled = false THEN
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
-- Verification Queries (run manually after applying; inspect results)
-- =====================================================================
--
-- 1. Confirm authenticated no longer has UPDATE privilege on public.comments:
-- SELECT grantee, privilege_type
-- FROM information_schema.role_table_grants
-- WHERE table_schema = 'public' AND table_name = 'comments'
--   AND grantee IN ('anon', 'authenticated')
-- ORDER BY grantee, privilege_type;
--
-- 2. Confirm comments_body_length_check, comments_top_level_only_check, and CASCADE FKs exist:
-- SELECT conname, contype, confdeltype, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid = 'public.comments'::regclass
-- ORDER BY conname;
--
-- 3. Confirm comments_select_video_owner and comments_public_select_visible policies exist:
-- SELECT policyname, cmd, roles, qual, with_check
-- FROM pg_policies
-- WHERE schemaname = 'public' AND tablename = 'comments'
-- ORDER BY policyname;
--
-- 4. Check videos.comment_count drift against actual comments rows:
-- SELECT v.id, v.comment_count, count(c.id) AS actual_comments
-- FROM public.videos v
-- LEFT JOIN public.comments c ON c.video_id = v.id
-- GROUP BY v.id
-- HAVING v.comment_count IS DISTINCT FROM count(c.id);
--
-- (If any drift exists, reconcile once with:)
-- UPDATE public.videos v
-- SET comment_count = COALESCE((SELECT count(*)::bigint FROM public.comments c WHERE c.video_id = v.id), 0);
--
-- 5. Confirm authenticated UPDATE column grants on public.videos (the 7 existing + comments_enabled):
-- SELECT column_name
-- FROM information_schema.column_privileges
-- WHERE table_schema = 'public' AND table_name = 'videos'
--   AND grantee = 'authenticated' AND privilege_type = 'UPDATE'
-- ORDER BY column_name;
--
-- 6. Confirm public.reports has zero grants for anon/authenticated and CASCADE FKs:
-- SELECT grantee, privilege_type
-- FROM information_schema.role_table_grants
-- WHERE table_schema = 'public' AND table_name = 'reports';
--
-- SELECT conname, confdeltype, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid = 'public.reports'::regclass;
--
-- 7. Transactional test check (rolls back cleanly):
-- BEGIN;
--   SET LOCAL ROLE anon;
--   -- Should fail: permission denied on public.reports and submit_report
--   -- SELECT count(*) FROM public.reports;
--   -- SELECT public.submit_report('video', '00000000-0000-0000-0000-000000000000', 'spam', '');
-- ROLLBACK;
