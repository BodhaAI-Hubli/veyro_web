-- 20261219000000_shorts_v1.sql
-- Additive migration (FILE ONLY — review and apply manually in Supabase).
-- Adds Shorts metadata columns, validated CHECK constraints, partial feed index,
-- tightened INSERT privilege + RLS WITH CHECK (Design A + B), and immutability guard
-- additions for is_short, width, and height.
-- Does NOT modify creator UPDATE grants (still limited to the 8 metadata columns).

-- =====================================================================
-- 1. New columns on public.videos
-- =====================================================================
ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS is_short boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS width integer NULL,
  ADD COLUMN IF NOT EXISTS height integer NULL;

-- =====================================================================
-- 2. Validated CHECK constraints (0 violating rows confirmed live)
-- =====================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.videos'::regclass
      AND conname = 'videos_file_size_bytes_check'
  ) THEN
    ALTER TABLE public.videos
      ADD CONSTRAINT videos_file_size_bytes_check
      CHECK (file_size_bytes BETWEEN 1 AND 104857600);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.videos'::regclass
      AND conname = 'videos_mime_type_check'
  ) THEN
    ALTER TABLE public.videos
      ADD CONSTRAINT videos_mime_type_check
      CHECK (mime_type = 'video/mp4');
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.videos'::regclass
      AND conname = 'videos_dimensions_bounds_check'
  ) THEN
    ALTER TABLE public.videos
      ADD CONSTRAINT videos_dimensions_bounds_check
      CHECK (
        (width IS NULL OR width BETWEEN 1 AND 8192)
        AND (height IS NULL OR height BETWEEN 1 AND 8192)
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.videos'::regclass
      AND conname = 'videos_short_requirements_check'
  ) THEN
    ALTER TABLE public.videos
      ADD CONSTRAINT videos_short_requirements_check
      CHECK (
        NOT is_short
        OR (
          duration_seconds IS NOT NULL
          AND duration_seconds BETWEEN 1 AND 60
          AND width IS NOT NULL
          AND height IS NOT NULL
          AND width > 0
          AND height >= width
          AND file_size_bytes <= 52428800
        )
      );
  END IF;
END $$;

-- =====================================================================
-- 3. Partial index for Shorts feed (ready + public + is_short)
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_videos_shorts_public_ready_created
  ON public.videos (created_at DESC, id DESC)
  WHERE is_short = true AND visibility = 'public' AND status = 'ready';

-- =====================================================================
-- 4. Close the INSERT gap (Design A + B)
--    B: Replace table-level INSERT with explicit column-level INSERT grant
--    A: Tighten videos_insert_own WITH CHECK (draft only, zeroed counters,
--       null server/media columns, storage_key under videos/<profile_id>/)
-- =====================================================================
REVOKE INSERT ON public.videos FROM anon, authenticated;
GRANT INSERT (
  profile_id,
  channel_id,
  title,
  description,
  category,
  language,
  tags,
  visibility,
  audience,
  comments_enabled,
  storage_key,
  original_filename,
  mime_type,
  file_size_bytes,
  status,
  duration_seconds,
  is_short,
  width,
  height
) ON public.videos TO authenticated;

DROP POLICY IF EXISTS videos_insert_own ON public.videos;
CREATE POLICY videos_insert_own ON public.videos
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND EXISTS (
      SELECT 1
      FROM public.channels c
      WHERE c.id = videos.channel_id
        AND c.profile_id = public.current_profile_id()
    )
    AND status = 'draft'
    AND storage_key LIKE ('videos/' || profile_id::text || '/%')
    AND view_count = 0
    AND like_count = 0
    AND comment_count = 0
    AND thumbnail_url IS NULL
    AND thumbnail_storage_key IS NULL
    AND hls_storage_key IS NULL
    AND processed_at IS NULL
    AND processing_error IS NULL
  );

-- =====================================================================
-- 5. Add is_short, width, height to guard_video_immutable_columns()
--    (three extra OR lines only; creator UPDATE grants unchanged)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.guard_video_immutable_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
BEGIN
    NEW.updated_at := now();

    IF pg_trigger_depth() <= 1
       AND current_user IN ('anon', 'authenticated') THEN
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.profile_id IS DISTINCT FROM OLD.profile_id
           OR NEW.channel_id IS DISTINCT FROM OLD.channel_id
           OR NEW.status IS DISTINCT FROM OLD.status
           OR NEW.storage_key IS DISTINCT FROM OLD.storage_key
           OR NEW.original_filename IS DISTINCT FROM OLD.original_filename
           OR NEW.mime_type IS DISTINCT FROM OLD.mime_type
           OR NEW.file_size_bytes IS DISTINCT FROM OLD.file_size_bytes
           OR NEW.thumbnail_url IS DISTINCT FROM OLD.thumbnail_url
           OR NEW.thumbnail_storage_key IS DISTINCT FROM OLD.thumbnail_storage_key
           OR NEW.hls_storage_key IS DISTINCT FROM OLD.hls_storage_key
           OR NEW.duration_seconds IS DISTINCT FROM OLD.duration_seconds
           OR NEW.is_short IS DISTINCT FROM OLD.is_short
           OR NEW.width IS DISTINCT FROM OLD.width
           OR NEW.height IS DISTINCT FROM OLD.height
           OR NEW.processed_at IS DISTINCT FROM OLD.processed_at
           OR NEW.processing_error IS DISTINCT FROM OLD.processing_error
           OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
            RAISE EXCEPTION 'Server-managed video columns cannot be modified directly'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- =====================================================================
-- Verification Queries (run manually before/after applying)
-- =====================================================================
--
-- 1. Confirm NO omitted NOT NULL column on public.videos lacks a DEFAULT:
-- SELECT column_name, data_type, is_nullable, column_default
-- FROM information_schema.columns
-- WHERE table_schema = 'public' AND table_name = 'videos'
--   AND is_nullable = 'NO' AND column_default IS NULL
--   AND column_name NOT IN (
--     'profile_id', 'channel_id', 'title', 'description', 'category', 'language',
--     'tags', 'visibility', 'audience', 'comments_enabled', 'storage_key',
--     'original_filename', 'mime_type', 'file_size_bytes', 'status',
--     'duration_seconds', 'is_short', 'width', 'height'
--   );
--
-- 2. Confirm authenticated INSERT is column-level only and UPDATE remains 8 columns:
-- SELECT privilege_type, column_name
-- FROM information_schema.column_privileges
-- WHERE table_schema = 'public' AND table_name = 'videos'
--   AND grantee = 'authenticated'
-- ORDER BY privilege_type, column_name;

-- =====================================================================
-- ROLLBACK (manual — restore previous grants, policy, trigger, and schema)
-- =====================================================================
-- CREATE OR REPLACE FUNCTION public.guard_video_immutable_columns()
-- RETURNS trigger
-- LANGUAGE plpgsql
-- SECURITY INVOKER
-- SET search_path TO 'public'
-- AS $function$
-- BEGIN
--     NEW.updated_at := now();
--
--     IF pg_trigger_depth() <= 1
--        AND current_user IN ('anon', 'authenticated') THEN
--         IF NEW.id IS DISTINCT FROM OLD.id
--            OR NEW.profile_id IS DISTINCT FROM OLD.profile_id
--            OR NEW.channel_id IS DISTINCT FROM OLD.channel_id
--            OR NEW.status IS DISTINCT FROM OLD.status
--            OR NEW.storage_key IS DISTINCT FROM OLD.storage_key
--            OR NEW.original_filename IS DISTINCT FROM OLD.original_filename
--            OR NEW.mime_type IS DISTINCT FROM OLD.mime_type
--            OR NEW.file_size_bytes IS DISTINCT FROM OLD.file_size_bytes
--            OR NEW.thumbnail_url IS DISTINCT FROM OLD.thumbnail_url
--            OR NEW.thumbnail_storage_key IS DISTINCT FROM OLD.thumbnail_storage_key
--            OR NEW.hls_storage_key IS DISTINCT FROM OLD.hls_storage_key
--            OR NEW.duration_seconds IS DISTINCT FROM OLD.duration_seconds
--            OR NEW.processed_at IS DISTINCT FROM OLD.processed_at
--            OR NEW.processing_error IS DISTINCT FROM OLD.processing_error
--            OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
--             RAISE EXCEPTION 'Server-managed video columns cannot be modified directly'
--                 USING ERRCODE = '42501';
--         END IF;
--     END IF;
--
--     RETURN NEW;
-- END;
-- $function$;
--
-- REVOKE INSERT ON public.videos FROM authenticated;
-- GRANT INSERT ON public.videos TO authenticated;
--
-- DROP POLICY IF EXISTS videos_insert_own ON public.videos;
-- CREATE POLICY videos_insert_own ON public.videos
--   FOR INSERT TO authenticated
--   WITH CHECK (
--     profile_id = public.current_profile_id()
--     AND EXISTS (
--       SELECT 1
--       FROM public.channels c
--       WHERE c.id = videos.channel_id
--         AND c.profile_id = public.current_profile_id()
--     )
--   );
--
-- DROP INDEX IF EXISTS public.idx_videos_shorts_public_ready_created;
-- ALTER TABLE public.videos
--   DROP CONSTRAINT IF EXISTS videos_short_requirements_check,
--   DROP CONSTRAINT IF EXISTS videos_dimensions_bounds_check,
--   DROP CONSTRAINT IF EXISTS videos_mime_type_check,
--   DROP CONSTRAINT IF EXISTS videos_file_size_bytes_check;
-- ALTER TABLE public.videos
--   DROP COLUMN IF EXISTS height,
--   DROP COLUMN IF EXISTS width,
--   DROP COLUMN IF EXISTS is_short;
