-- 20261213000000_subscriptions_hardening.sql
-- OPTIONAL hardening & feed-index migration (FILE ONLY — DO NOT AUTO-APPLY).
-- None of these statements are required for subscribe/unsubscribe or /subscriptions
-- to function against the live database schema.

-- Prevent anonymous or direct client UPDATE exposure on subscriptions
REVOKE SELECT ON public.subscriptions FROM anon;
REVOKE UPDATE ON public.subscriptions FROM authenticated;

-- Speed up subscriber channel lists ordered by most recently followed
CREATE INDEX IF NOT EXISTS idx_subscriptions_profile_created
  ON public.subscriptions (profile_id, created_at DESC);

-- Speed up /subscriptions recent ready public videos feed
CREATE INDEX IF NOT EXISTS idx_videos_channel_ready_public_created
  ON public.videos (channel_id, created_at DESC)
  WHERE status = 'ready' AND visibility = 'public';
