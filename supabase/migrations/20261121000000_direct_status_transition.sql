-- 20261121000000_direct_status_transition.sql
-- Additive migration: Support direct draft/uploaded -> ready status transition for MVP
-- Security rules:
--   1. Only the verified video owner (via Clerk JWT sub matching profiles.clerk_user_id) can call it.
--   2. Only 'draft' -> 'ready' or 'uploaded' -> 'ready' transitions are permitted.
--   3. Explicitly revokes execution from anon/public.

CREATE OR REPLACE FUNCTION public.transition_video_status(
  p_video_id UUID,
  p_expected_status TEXT,
  p_new_status TEXT
)
RETURNS SETOF public.videos
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clerk_user_id TEXT;
  v_is_service_role BOOLEAN;
  v_rows_updated INT;
BEGIN
  -- Rule 2: Strictly enforce permitted status transitions
  IF p_expected_status NOT IN ('draft', 'uploaded') OR p_new_status <> 'ready' THEN
    RAISE EXCEPTION 'Invalid status transition: only draft -> ready or uploaded -> ready is allowed';
  END IF;

  v_clerk_user_id := auth.jwt()->>'sub';
  v_is_service_role := (current_setting('role', true) = 'service_role');

  -- Rule 3: Anonymous callers cannot execute
  IF v_clerk_user_id IS NULL AND NOT v_is_service_role THEN
    RAISE EXCEPTION 'Authentication required: anonymous callers cannot transition video status';
  END IF;

  -- Rule 1: Video owner verification
  IF v_is_service_role THEN
    RETURN QUERY
    UPDATE public.videos
    SET status = p_new_status
    WHERE id = p_video_id
      AND status = p_expected_status
    RETURNING *;
  ELSE
    RETURN QUERY
    UPDATE public.videos v
    SET status = p_new_status
    FROM public.profiles p
    WHERE v.id = p_video_id
      AND v.status = p_expected_status
      AND v.profile_id = p.id
      AND p.clerk_user_id = v_clerk_user_id
    RETURNING v.*;
  END IF;

  GET DIAGNOSTICS v_rows_updated = ROW_COUNT;
  IF v_rows_updated = 0 THEN
    RAISE EXCEPTION 'Video status transition failed: video % not found, status is not %, or access denied', p_video_id, p_expected_status;
  END IF;
END;
$$;

-- Rule 3: Revoke execution from public and anon, grant only to authenticated and service_role
REVOKE ALL ON FUNCTION public.transition_video_status(UUID, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.transition_video_status(UUID, TEXT, TEXT) FROM anon;
GRANT EXECUTE ON FUNCTION public.transition_video_status(UUID, TEXT, TEXT) TO authenticated, service_role;
