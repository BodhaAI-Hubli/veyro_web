-- 20261203000000_upload_abort_and_stale_draft_cleanup.sql
-- Additive migration:
--   1. Update abort_video_upload_session so cancelling/aborting an upload also marks
--      the owning draft video as 'failed' and frees the 2 GB storage cap immediately.
--   2. Add cleanup_stale_upload_drafts() (SECURITY DEFINER, SET search_path = public)
--      with execution revoked from PUBLIC, anon, and authenticated.
--   3. Schedule daily execution via pg_cron when the extension is enabled.

-- =====================================================================
-- 1. Update abort_video_upload_session to free storage quota immediately
-- =====================================================================
CREATE OR REPLACE FUNCTION public.abort_video_upload_session(p_video_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_profile_id uuid;
BEGIN
    v_profile_id := public.current_profile_id();

    IF v_profile_id IS NULL THEN
        RAISE EXCEPTION 'Creator profile not found'
            USING ERRCODE = '42501';
    END IF;

    UPDATE public.video_upload_sessions
    SET
        status = 'aborted',
        updated_at = now()
    WHERE video_id = p_video_id
      AND profile_id = v_profile_id
      AND status = 'initiated';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Upload session not found or already closed'
            USING ERRCODE = 'P0002';
    END IF;

    -- Mark the owning draft video as failed so aborted uploads free creator quota immediately.
    -- Never modifies non-draft videos (such as 'ready').
    UPDATE public.videos
    SET
        status = 'failed',
        processing_error = 'Upload cancelled by creator',
        updated_at = now()
    WHERE id = p_video_id
      AND profile_id = v_profile_id
      AND status = 'draft';

    RETURN true;
END;
$function$;

-- =====================================================================
-- 2. Scheduled / server-only cleanup for stale drafts (> 24 hours old)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.cleanup_stale_upload_drafts()
RETURNS TABLE(aborted_sessions integer, failed_drafts integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
    v_cutoff timestamptz := now() - interval '24 hours';
    v_aborted_sessions integer := 0;
    v_failed_drafts integer := 0;
BEGIN
    -- Step A: Mark initiated upload sessions untouched for > 24 hours as aborted.
    UPDATE public.video_upload_sessions s
    SET
        status = 'aborted',
        updated_at = now()
    WHERE s.status = 'initiated'
      AND s.updated_at < v_cutoff;

    GET DIAGNOSTICS v_aborted_sessions = ROW_COUNT;

    -- Step B: Mark stale draft videos (> 24 hours old) as failed so they no longer
    -- count toward the 2 GB creator storage cap.
    -- Safety guarantees:
    --   - Never touches videos with status = 'ready' (or anything other than 'draft').
    --   - Skips drafts whose upload session was updated in the last 24 hours.
    --   - Skips drafts that still have an active 'initiated' or 'completed' session.
    UPDATE public.videos v
    SET
        status = 'failed',
        processing_error = COALESCE(v.processing_error, 'Upload expired after 24 hours'),
        updated_at = now()
    WHERE v.status = 'draft'
      AND v.created_at < v_cutoff
      AND v.updated_at < v_cutoff
      AND NOT EXISTS (
          SELECT 1
          FROM public.video_upload_sessions s
          WHERE s.video_id = v.id
            AND (
                s.updated_at >= v_cutoff
                OR s.status IN ('initiated', 'completed')
            )
      );

    GET DIAGNOSTICS v_failed_drafts = ROW_COUNT;

    RETURN QUERY SELECT v_aborted_sessions, v_failed_drafts;
END;
$function$;

REVOKE ALL ON FUNCTION public.cleanup_stale_upload_drafts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_stale_upload_drafts() TO service_role;

-- =====================================================================
-- 3. Optional pg_cron schedule (runs daily at 03:00 UTC if pg_cron is enabled)
-- =====================================================================
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        IF NOT EXISTS (
            SELECT 1 FROM cron.job WHERE jobname = 'veyro-cleanup-stale-drafts'
        ) THEN
            PERFORM cron.schedule(
                'veyro-cleanup-stale-drafts',
                '0 3 * * *',
                $cron$SELECT public.cleanup_stale_upload_drafts();$cron$
            );
        END IF;
    END IF;
END;
$$;
