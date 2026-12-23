-- 20261221000000_karnataka_regions.sql
-- Additive migration (FILE ONLY — review and apply manually in Supabase).
-- Adds optional Karnataka district slug columns (videos.region, channels.region),
-- validated CHECK constraints for the 31 official Karnataka districts,
-- additive column-level INSERT/UPDATE grants for authenticated creators,
-- and a partial index for the Local feed (ready, public videos & Shorts).
--
-- Leaves guard_video_immutable_columns() untouched: it is a blocklist, and
-- region is intentionally omitted from it so creators can edit video region.

-- =====================================================================
-- 1. Nullable region columns on public.channels and public.videos
-- =====================================================================
ALTER TABLE public.channels
  ADD COLUMN IF NOT EXISTS region text NULL;

ALTER TABLE public.videos
  ADD COLUMN IF NOT EXISTS region text NULL;

-- =====================================================================
-- 2. CHECK constraints restricting non-NULL slugs to Karnataka districts
-- =====================================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.channels'::regclass
      AND conname = 'channels_region_karnataka_check'
  ) THEN
    ALTER TABLE public.channels
      ADD CONSTRAINT channels_region_karnataka_check
      CHECK (
        region IS NULL
        OR region IN (
          'bagalkote',
          'ballari',
          'belagavi',
          'bengaluru-rural',
          'bengaluru-urban',
          'bidar',
          'chamarajanagara',
          'chikkaballapura',
          'chikkamagaluru',
          'chitradurga',
          'dakshina-kannada',
          'davanagere',
          'dharwad',
          'gadag',
          'hassan',
          'haveri',
          'kalaburagi',
          'kodagu',
          'kolar',
          'koppal',
          'mandya',
          'mysuru',
          'raichur',
          'ramanagara',
          'shivamogga',
          'tumakuru',
          'udupi',
          'uttara-kannada',
          'vijayanagara',
          'vijayapura',
          'yadgir'
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.videos'::regclass
      AND conname = 'videos_region_karnataka_check'
  ) THEN
    ALTER TABLE public.videos
      ADD CONSTRAINT videos_region_karnataka_check
      CHECK (
        region IS NULL
        OR region IN (
          'bagalkote',
          'ballari',
          'belagavi',
          'bengaluru-rural',
          'bengaluru-urban',
          'bidar',
          'chamarajanagara',
          'chikkaballapura',
          'chikkamagaluru',
          'chitradurga',
          'dakshina-kannada',
          'davanagere',
          'dharwad',
          'gadag',
          'hassan',
          'haveri',
          'kalaburagi',
          'kodagu',
          'kolar',
          'koppal',
          'mandya',
          'mysuru',
          'raichur',
          'ramanagara',
          'shivamogga',
          'tumakuru',
          'udupi',
          'uttara-kannada',
          'vijayanagara',
          'vijayapura',
          'yadgir'
        )
      );
  END IF;
END $$;

-- =====================================================================
-- 3. Column-level privileges for authenticated creators
--    - videos has column-level INSERT (19 cols) & UPDATE (8 cols), so region
--      MUST be granted explicitly for both /initialize and Studio PATCH.
--    - channels grants INSERT/UPDATE on region explicitly as well.
-- =====================================================================
GRANT INSERT (region), UPDATE (region) ON public.videos TO authenticated;
GRANT INSERT (region), UPDATE (region) ON public.channels TO authenticated;

-- =====================================================================
-- 4. Partial index for hyper-local feed (ready, public videos & Shorts)
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_videos_local_ready_public
  ON public.videos (region, created_at DESC, id DESC)
  WHERE status = 'ready' AND visibility = 'public' AND region IS NOT NULL;

-- =====================================================================
-- Verification Queries (run manually after applying)
-- =====================================================================
--
-- 1. Confirm authenticated has INSERT & UPDATE on videos.region and channels.region:
-- SELECT table_name, privilege_type, column_name
-- FROM information_schema.column_privileges
-- WHERE table_schema = 'public'
--   AND table_name IN ('videos', 'channels')
--   AND grantee = 'authenticated'
--   AND column_name = 'region'
-- ORDER BY table_name, privilege_type;
--
-- 2. Confirm CHECK constraints and partial index exist:
-- SELECT conname, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid IN ('public.videos'::regclass, 'public.channels'::regclass)
--   AND conname IN ('videos_region_karnataka_check', 'channels_region_karnataka_check');
--
-- SELECT indexname, indexdef
-- FROM pg_indexes
-- WHERE schemaname = 'public' AND indexname = 'idx_videos_local_ready_public';

-- =====================================================================
-- ROLLBACK (manual — restores previous schema and privileges)
-- =====================================================================
-- DROP INDEX IF EXISTS public.idx_videos_local_ready_public;
-- REVOKE INSERT (region), UPDATE (region) ON public.videos FROM authenticated;
-- ALTER TABLE public.videos DROP CONSTRAINT IF EXISTS videos_region_karnataka_check;
-- ALTER TABLE public.channels DROP CONSTRAINT IF EXISTS channels_region_karnataka_check;
-- ALTER TABLE public.videos DROP COLUMN IF EXISTS region;
-- ALTER TABLE public.channels DROP COLUMN IF EXISTS region;
