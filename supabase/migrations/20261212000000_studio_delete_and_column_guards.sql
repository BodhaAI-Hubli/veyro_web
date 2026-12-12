-- 20261212000000_studio_delete_and_column_guards.sql
-- Additive migration (DO NOT AUTO-APPLY — review and apply manually):
--   1. Add set_video_thumbnail(p_video_id uuid, p_thumbnail_storage_key text) RPC
--      (server resolves thumbnail_url from thumbnail_storage_key on read; never client-set).
--   2. Add delete_creator_video(p_video_id uuid) RPC with ownership check and
--      safe cleanup of any non-cascading child FKs (likes, saved_videos, watch_history,
--      comments, video_views, video_upload_sessions, video_processing_jobs, etc.).
--   3. Revoke direct DELETE and broad UPDATE from authenticated on public.videos,
--      granting UPDATE only on creator-editable metadata columns, backed by a
--      BEFORE UPDATE immutability trigger.
--
-- Known child tables referencing public.videos (from schema/RLS audit):
--   likes, saved_videos, watch_history, comments, video_views,
--   video_upload_sessions, video_processing_jobs.
-- Inspect live ON DELETE rules before applying with:
--   SELECT conrelid::regclass AS table_name, conname, confdeltype
--   FROM pg_constraint
--   WHERE confrelid = 'public.videos'::regclass AND contype = 'f';

-- =====================================================================
-- 1. Server-verified thumbnail persistence (no p_thumbnail_url parameter)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.set_video_thumbnail(
    p_video_id uuid,
    p_thumbnail_storage_key text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_profile_id uuid;
    v_expected_prefix text;
    v_filename text;
BEGIN
    v_profile_id := public.current_profile_id();

    IF v_profile_id IS NULL THEN
        RAISE EXCEPTION 'Creator profile not found'
            USING ERRCODE = '42501';
    END IF;

    IF p_thumbnail_storage_key IS NULL OR length(trim(p_thumbnail_storage_key)) = 0 THEN
        RAISE EXCEPTION 'Invalid thumbnail storage key'
            USING ERRCODE = '22023';
    END IF;

    v_expected_prefix := 'thumbnails/' || v_profile_id::text || '/' || p_video_id::text || '/';

    IF left(p_thumbnail_storage_key, length(v_expected_prefix)) <> v_expected_prefix THEN
        RAISE EXCEPTION 'Thumbnail storage key prefix mismatch'
            USING ERRCODE = '42501';
    END IF;

    v_filename := substr(p_thumbnail_storage_key, length(v_expected_prefix) + 1);

    IF length(v_filename) = 0
       OR position('..' in v_filename) > 0
       OR position('\' in v_filename) > 0
       OR position('/' in v_filename) > 0 THEN
        RAISE EXCEPTION 'Invalid thumbnail filename'
            USING ERRCODE = '22023';
    END IF;

    -- Keep thumbnail_url NULL so read services derive the URL dynamically from thumbnail_storage_key.
    UPDATE public.videos
    SET
        thumbnail_storage_key = p_thumbnail_storage_key,
        thumbnail_url = NULL,
        updated_at = now()
    WHERE id = p_video_id
      AND profile_id = v_profile_id
      AND status IN ('draft', 'ready');

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Video not found or access denied'
            USING ERRCODE = 'P0002';
    END IF;

    RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_video_thumbnail(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_video_thumbnail(uuid, text) TO authenticated, service_role;

-- =====================================================================
-- 2. Owner-only hard delete RPC (safe across all child FK ON DELETE modes)
-- =====================================================================
CREATE OR REPLACE FUNCTION public.delete_creator_video(p_video_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_profile_id uuid;
    v_video_id uuid;
    v_fk record;
BEGIN
    v_profile_id := public.current_profile_id();

    IF v_profile_id IS NULL THEN
        RAISE EXCEPTION 'Creator profile not found'
            USING ERRCODE = '42501';
    END IF;

    SELECT v.id
    INTO v_video_id
    FROM public.videos v
    WHERE v.id = p_video_id
      AND v.profile_id = v_profile_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Video not found or access denied'
            USING ERRCODE = 'P0002';
    END IF;

    -- Delete rows in any child tables whose FK to public.videos uses
    -- NO ACTION ('a') or RESTRICT ('r') so hard delete cannot be blocked.
    FOR v_fk IN
        SELECT
            n.nspname AS schema_name,
            c.relname AS table_name,
            a.attname AS column_name
        FROM pg_constraint con
        JOIN pg_class c ON c.oid = con.conrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = con.conkey[1]
        WHERE con.confrelid = 'public.videos'::regclass
          AND con.contype = 'f'
          AND con.confdeltype IN ('a', 'r')
          AND array_length(con.conkey, 1) = 1
    LOOP
        EXECUTE format(
            'DELETE FROM %I.%I WHERE %I = $1',
            v_fk.schema_name,
            v_fk.table_name,
            v_fk.column_name
        )
        USING v_video_id;
    END LOOP;

    DELETE FROM public.videos
    WHERE id = v_video_id
      AND profile_id = v_profile_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Video delete failed'
            USING ERRCODE = 'P0002';
    END IF;

    RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_creator_video(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_creator_video(uuid) TO authenticated, service_role;

-- =====================================================================
-- 3. Lock down direct DELETE and server-managed columns on public.videos
-- =====================================================================
DROP POLICY IF EXISTS videos_delete_own ON public.videos;
REVOKE DELETE ON public.videos FROM anon, authenticated;

REVOKE UPDATE ON public.videos FROM anon, authenticated;
GRANT UPDATE (
    title,
    description,
    category,
    language,
    tags,
    audience,
    visibility
) ON public.videos TO authenticated;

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

DROP TRIGGER IF EXISTS trg_videos_guard_immutable_columns ON public.videos;
CREATE TRIGGER trg_videos_guard_immutable_columns
    BEFORE UPDATE ON public.videos
    FOR EACH ROW
    EXECUTE FUNCTION public.guard_video_immutable_columns();
