-- 20261228000000_hubli_dharwad_local_first.sql
-- FILE ONLY — Review carefully and apply manually in Supabase SQL Editor.
--
-- IMPORTANT DESIGN NOTES (mirrored in docs/ARCHITECTURE.md):
--   - `channels.region` stays `'dharwad'` for compatibility with existing
--     Karnataka district CHECK constraints and multi-district expansion.
--   - `channels.area` and `videos.area` are the real local Hubli-Dharwad filters.
--   - `channels.featured_note` is PUBLIC display copy for `/creators` —
--     NEVER store private/internal moderation notes in `featured_note`.
--   - Account deletion needs its own SECURITY DEFINER function because
--     `DELETE` on `public.channels` is revoked from `authenticated`.
--
-- STATEMENT ORDER:
--   1. New columns
--   2. CHECK constraints (`subscriber_count` added NOT VALID)
--   3. One-time recount of `subscriber_count` from `public.subscriptions`
--   4. VALIDATE `channels_subscriber_count_non_negative_check`
--   5. `BEFORE UPDATE` trigger `trg_channels_set_updated_at`
--   6. REVOKE broad grants on `public.channels` & re-grant SELECT
--   7. Column-level INSERT/UPDATE GRANTs on `public.channels` + additive `videos.area`
--   8. Partial indexes

-- =====================================================================
-- PRE-CHECK (run manually first to inspect any subscriber_count drift)
-- =====================================================================
-- SELECT
--   c.id,
--   c.handle,
--   c.subscriber_count AS stored_count,
--   COUNT(s.id)::integer AS actual_count,
--   (c.subscriber_count - COUNT(s.id)::integer) AS diff
-- FROM public.channels c
-- LEFT JOIN public.subscriptions s ON s.channel_id = c.id
-- GROUP BY c.id, c.handle, c.subscriber_count
-- HAVING c.subscriber_count IS DISTINCT FROM COUNT(s.id)::integer
-- ORDER BY ABS(c.subscriber_count - COUNT(s.id)::integer) DESC;

-- =====================================================================
-- 1. New columns on public.channels and public.videos
-- =====================================================================
ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS area text NULL,
  ADD COLUMN IF NOT EXISTS primary_category text NULL,
  ADD COLUMN IF NOT EXISTS is_verified_local boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS featured_note text NULL;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS area text NULL;

-- =====================================================================
-- 2. CHECK constraints (synced with config/hubli-dharwad.ts)
-- =====================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.channels'::regclass
      AND conname = 'channels_subscriber_count_non_negative_check'
  ) THEN
    ALTER TABLE public.channels
      ADD CONSTRAINT channels_subscriber_count_non_negative_check
      CHECK (subscriber_count >= 0) NOT VALID;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.channels'::regclass
      AND conname = 'channels_area_hubli_dharwad_check'
  ) THEN
    ALTER TABLE public.channels
      ADD CONSTRAINT channels_area_hubli_dharwad_check
      CHECK (
        area IS NULL
        OR area IN (
          'hubballi',
          'dharwad',
          'vidyanagar',
          'keshwapur',
          'gokul-road',
          'deshpande-nagar',
          'old-hubballi',
          'saptapur',
          'kalyan-nagar',
          'navanagar',
          'unkal',
          'rayapur',
          'kalghatgi',
          'kundgol',
          'navalgund',
          'alnavar',
          'annigeri'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.channels'::regclass
      AND conname = 'channels_primary_category_check'
  ) THEN
    ALTER TABLE public.channels
      ADD CONSTRAINT channels_primary_category_check
      CHECK (
        primary_category IS NULL
        OR primary_category IN (
          'local-news',
          'food-street-eats',
          'education',
          'agri-rural',
          'startups-tech',
          'culture-music',
          'travel',
          'sports',
          'comedy',
          'other'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.videos'::regclass
      AND conname = 'videos_area_hubli_dharwad_check'
  ) THEN
    ALTER TABLE public.videos
      ADD CONSTRAINT videos_area_hubli_dharwad_check
      CHECK (
        area IS NULL
        OR area IN (
          'hubballi',
          'dharwad',
          'vidyanagar',
          'keshwapur',
          'gokul-road',
          'deshpande-nagar',
          'old-hubballi',
          'saptapur',
          'kalyan-nagar',
          'navanagar',
          'unkal',
          'rayapur',
          'kalghatgi',
          'kundgol',
          'navalgund',
          'alnavar',
          'annigeri'
        )
      );
  END IF;
END $$;

-- =====================================================================
-- 3. One-time recount of channels.subscriber_count from subscriptions
-- =====================================================================
UPDATE public.channels c
SET subscriber_count = COALESCE(s.actual_count, 0)
FROM (
  SELECT c2.id, COUNT(sub.id)::integer AS actual_count
  FROM public.channels c2
  LEFT JOIN public.subscriptions sub ON sub.channel_id = c2.id
  GROUP BY c2.id
) s
WHERE c.id = s.id
  AND c.subscriber_count IS DISTINCT FROM COALESCE(s.actual_count, 0);

-- =====================================================================
-- 4. Validate subscriber_count non-negative CHECK constraint
-- =====================================================================
ALTER TABLE public.channels
  VALIDATE CONSTRAINT channels_subscriber_count_non_negative_check;

-- =====================================================================
-- 5. BEFORE UPDATE trigger for channels.updated_at
--    Leaves trg_channels_guard_subscriber_count untouched.
-- =====================================================================
CREATE OR REPLACE FUNCTION public.set_channels_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.set_channels_updated_at() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_channels_set_updated_at ON public.channels;
CREATE TRIGGER trg_channels_set_updated_at
  BEFORE UPDATE ON public.channels
  FOR EACH ROW
  EXECUTE FUNCTION public.set_channels_updated_at();

-- =====================================================================
-- 6. REVOKE broad privileges on public.channels and re-grant SELECT
-- =====================================================================
REVOKE INSERT, UPDATE, DELETE ON public.channels FROM anon, authenticated;
GRANT SELECT ON public.channels TO anon, authenticated;

-- =====================================================================
-- 7. Column-level INSERT/UPDATE GRANTs on public.channels + videos.area
--    NO INSERT/UPDATE grant on: id, created_at, updated_at, subscriber_count,
--    is_verified_local, is_featured, featured_note.
--    NO DELETE grant for anon or authenticated.
-- =====================================================================
GRANT INSERT (
  profile_id,
  channel_name,
  handle,
  description,
  avatar_url,
  banner_url,
  region,
  area,
  primary_category
) ON public.channels TO authenticated;

GRANT UPDATE (
  channel_name,
  handle,
  description,
  avatar_url,
  banner_url,
  region,
  area,
  primary_category
) ON public.channels TO authenticated;

GRANT INSERT (area), UPDATE (area) ON public.videos TO authenticated;

-- =====================================================================
-- 8. Partial indexes for /explore and /creators
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_videos_area_ready_public
  ON public.videos (area, created_at DESC, id DESC)
  WHERE status = 'ready' AND visibility = 'public' AND area IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_channels_area_category
  ON public.channels (area, primary_category, subscriber_count DESC)
  WHERE area IS NOT NULL OR primary_category IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_channels_featured
  ON public.channels (subscriber_count DESC)
  WHERE is_featured = true;

-- =====================================================================
-- VERIFICATION QUERY: authenticated column privileges on channels & videos
-- (run manually after applying to confirm the exact allowed columns)
-- =====================================================================
-- SELECT
--   table_name,
--   privilege_type,
--   column_name
-- FROM information_schema.column_privileges
-- WHERE table_schema = 'public'
--   AND table_name IN ('channels', 'videos')
--   AND grantee = 'authenticated'
-- ORDER BY table_name, privilege_type, column_name;

-- =====================================================================
-- VERIFICATION TEST BLOCK (run manually after applying — fully rolled back!)
-- Replace <YOUR_CLERK_USER_ID> and <YOUR_PROFILE_ID> with a real creator.
-- =====================================================================
/*
BEGIN;

DO $$
DECLARE
  v_clerk_id text := '<YOUR_CLERK_USER_ID>';
  v_profile_id uuid := '<YOUR_PROFILE_ID>'::uuid;
  v_channel_id uuid;
  v_old_updated_at timestamptz;
  v_new_updated_at timestamptz;
  v_failed boolean;
BEGIN
  SELECT id INTO v_channel_id
  FROM public.channels
  WHERE profile_id = v_profile_id
  LIMIT 1;

  IF v_channel_id IS NULL THEN
    RAISE EXCEPTION 'No channel found for profile_id %', v_profile_id;
  END IF;

  -- Shift updated_at back as postgres so we prove trg_channels_set_updated_at updates it
  UPDATE public.channels
  SET updated_at = now() - interval '1 hour'
  WHERE id = v_channel_id
  RETURNING updated_at INTO v_old_updated_at;

  -- Simulate authenticated JWT caller
  PERFORM set_config(
    'request.jwt.claims',
    json_build_object('sub', v_clerk_id, 'role', 'authenticated')::text,
    true
  );
  EXECUTE 'SET LOCAL ROLE authenticated';

  -- Negative 1: set is_verified_local
  v_failed := false;
  BEGIN
    UPDATE public.channels SET is_verified_local = true WHERE id = v_channel_id;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'FAIL: authenticated could update is_verified_local'; END IF;

  -- Negative 2: set is_featured
  v_failed := false;
  BEGIN
    UPDATE public.channels SET is_featured = true WHERE id = v_channel_id;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'FAIL: authenticated could update is_featured'; END IF;

  -- Negative 3: insert channel with subscriber_count = 99999
  v_failed := false;
  BEGIN
    INSERT INTO public.channels (profile_id, channel_name, handle, subscriber_count)
    VALUES (v_profile_id, 'Spoof Channel', 'spoof-test-99999', 99999);
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'FAIL: authenticated could insert subscriber_count'; END IF;

  -- Negative 4: update id
  v_failed := false;
  BEGIN
    UPDATE public.channels SET id = gen_random_uuid() WHERE id = v_channel_id;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'FAIL: authenticated could update id'; END IF;

  -- Negative 5: update subscriber_count
  v_failed := false;
  BEGIN
    UPDATE public.channels SET subscriber_count = 99999 WHERE id = v_channel_id;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'FAIL: authenticated could update subscriber_count'; END IF;

  -- Negative 6: delete channel
  v_failed := false;
  BEGIN
    DELETE FROM public.channels WHERE id = v_channel_id;
  EXCEPTION WHEN insufficient_privilege THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'FAIL: authenticated could delete channel'; END IF;

  -- Negative 7: invalid area slug
  v_failed := false;
  BEGIN
    UPDATE public.channels SET area = 'invalid-area-slug' WHERE id = v_channel_id;
  EXCEPTION WHEN check_violation THEN v_failed := true;
  END;
  IF NOT v_failed THEN RAISE EXCEPTION 'FAIL: invalid area slug passed CHECK constraint'; END IF;

  -- Positive: legitimate update of channel_name, area, primary_category
  UPDATE public.channels
  SET channel_name = 'Legit Test Name',
      area = 'vidyanagar',
      primary_category = 'startups-tech'
  WHERE id = v_channel_id
  RETURNING updated_at INTO v_new_updated_at;

  IF v_new_updated_at <= v_old_updated_at THEN
    RAISE EXCEPTION 'FAIL: trg_channels_set_updated_at did not advance updated_at';
  END IF;

  RAISE NOTICE 'ALL 8 CHANNELS SECURITY & TRIGGER TESTS PASSED.';
END $$;

ROLLBACK;
*/

-- =====================================================================
-- ROLLBACK (manual — restores previous grants and removes new objects)
-- =====================================================================
/*
DROP INDEX IF EXISTS public.idx_channels_featured;
DROP INDEX IF EXISTS public.idx_channels_area_category;
DROP INDEX IF EXISTS public.idx_videos_area_ready_public;

DROP TRIGGER IF EXISTS trg_channels_set_updated_at ON public.channels;
DROP FUNCTION IF EXISTS public.set_channels_updated_at();

REVOKE INSERT (
  profile_id, channel_name, handle, description, avatar_url,
  banner_url, region, area, primary_category
) ON public.channels FROM authenticated;
REVOKE UPDATE (
  channel_name, handle, description, avatar_url,
  banner_url, region, area, primary_category
) ON public.channels FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.channels TO authenticated;
GRANT SELECT ON public.channels TO anon;

REVOKE INSERT (area), UPDATE (area) ON public.videos FROM authenticated;

ALTER TABLE public.videos DROP CONSTRAINT IF EXISTS videos_area_hubli_dharwad_check;
ALTER TABLE public.channels DROP CONSTRAINT IF EXISTS channels_primary_category_check;
ALTER TABLE public.channels DROP CONSTRAINT IF EXISTS channels_area_hubli_dharwad_check;
ALTER TABLE public.channels DROP CONSTRAINT IF EXISTS channels_subscriber_count_non_negative_check;

ALTER TABLE public.videos DROP COLUMN IF EXISTS area;
ALTER TABLE public.channels DROP COLUMN IF EXISTS featured_note;
ALTER TABLE public.channels DROP COLUMN IF EXISTS is_featured;
ALTER TABLE public.channels DROP COLUMN IF EXISTS is_verified_local;
ALTER TABLE public.channels DROP COLUMN IF EXISTS primary_category;
ALTER TABLE public.channels DROP COLUMN IF EXISTS area;
*/
