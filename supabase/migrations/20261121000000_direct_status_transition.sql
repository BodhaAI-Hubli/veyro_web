-- 20261121000000_direct_status_transition.sql
-- Additive migration: Support direct draft -> ready status transition for MVP without transcoding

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
BEGIN
  -- If invoked in an authenticated Clerk session, verify ownership via profiles
  IF auth.jwt() IS NOT NULL AND auth.jwt()->>'sub' IS NOT NULL THEN
    RETURN QUERY
    UPDATE public.videos v
    SET status = p_new_status
    FROM public.profiles p
    WHERE v.id = p_video_id
      AND v.status = p_expected_status
      AND v.profile_id = p.id
      AND p.clerk_user_id = auth.jwt()->>'sub'
    RETURNING v.*;
  ELSE
    RETURN QUERY
    UPDATE public.videos
    SET status = p_new_status
    WHERE id = p_video_id
      AND status = p_expected_status
    RETURNING *;
  END IF;
END;
$$;
