# VEYRO Moderation & Launch Operations Runbook

> Run every SQL query below in the **Supabase SQL Editor** (`postgres` / `service_role` context). Never expose `service_role` keys in application code.

---

## 1. Reviewing Open Reports

`public.reports` has no client `SELECT` or `INSERT` grants — reports are written only via `public.submit_report(...)` and reviewed here.

```sql
-- Open reports (most recent first)
SELECT
  r.id,
  r.created_at,
  r.target_type,
  r.target_id,
  r.reason,
  r.note,
  rp.username AS reporter_username,
  v.title AS video_title,
  v.visibility AS video_visibility,
  v.status AS video_status,
  c.body AS comment_body
FROM public.reports r
LEFT JOIN public.profiles rp ON rp.id = r.reporter_profile_id
LEFT JOIN public.videos v
  ON r.target_type = 'video' AND v.id = r.target_id
LEFT JOIN public.comments c
  ON r.target_type = 'comment' AND c.id = r.target_id
ORDER BY r.created_at DESC
LIMIT 100;
```

```sql
-- Group repeat reports by target (triage highest-volume items first)
SELECT
  target_type,
  target_id,
  COUNT(*) AS report_count,
  MIN(created_at) AS first_reported_at,
  MAX(created_at) AS last_reported_at,
  ARRAY_AGG(DISTINCT reason) AS reasons
FROM public.reports
GROUP BY target_type, target_id
HAVING COUNT(*) >= 2
ORDER BY report_count DESC, last_reported_at DESC;
```

---

## 2. Unpublishing or Removing Violating Content

### Hide a video immediately (reversible — preferred first action for takedowns/reviews)

```sql
-- Unpublish a video so it disappears from Home, Explore, Shorts, Search, and Watch
UPDATE public.videos
SET visibility = 'private'
WHERE id = '<VIDEO_UUID>';
```

> After updating, trigger cache invalidation or wait for the `public-videos` / `explore` / `watch` cache window (`minutes`) to expire.

### Record Backblaze B2 object keys before hard-deleting a video

```sql
SELECT id, profile_id, channel_id, storage_key, thumbnail_storage_key
FROM public.videos
WHERE id = '<VIDEO_UUID>';
```

Delete the row only after capturing `storage_key` and `thumbnail_storage_key` so orphaned B2 files can be deleted from the bucket as well:

```sql
DELETE FROM public.videos
WHERE id = '<VIDEO_UUID>';
```

### Remove a violating comment

```sql
-- `maintain_video_comment_count` updates videos.comment_count automatically on DELETE.
DELETE FROM public.comments
WHERE id = '<COMMENT_UUID>';
```

---

## 3. Curating Local Creators & Featured This Week (`/creators`)

> **WARNING: `public.channels.featured_note` is PUBLIC.**
> Anyone browsing `/creators` can read it. Never store private emails, phone numbers, internal review comments, or moderation notes in `featured_note`.

Creators cannot write `is_verified_local`, `is_featured`, or `featured_note` — those columns are excluded from authenticated `INSERT`/`UPDATE` grants in `20261228000000_hubli_dharwad_local_first.sql`.

```sql
-- Verify a genuine Hubli-Dharwad creator ("Local creator" badge)
UPDATE public.channels
SET is_verified_local = true
WHERE handle = '<channel_handle>';

-- Remove verification badge
UPDATE public.channels
SET is_verified_local = false
WHERE handle = '<channel_handle>';

-- Feature a creator in "Featured this week"
UPDATE public.channels
SET
  is_featured = true,
  featured_note = 'Short public highlight about why Hubli-Dharwad viewers should watch this week.'
WHERE handle = '<channel_handle>';

-- Rotate out previously featured creators
UPDATE public.channels
SET
  is_featured = false,
  featured_note = NULL
WHERE is_featured = true;
```

```sql
-- Inspect currently featured and verified channels
SELECT handle, channel_name, area, primary_category, is_verified_local, is_featured, featured_note
FROM public.channels
WHERE is_verified_local = true OR is_featured = true
ORDER BY is_featured DESC, subscriber_count DESC;
```

---

## 4. Account Deletion Checklist (Clerk + Supabase + Backblaze B2)

`DELETE` on `public.channels` is intentionally revoked from `anon` and `authenticated` after migration `20261228000000_hubli_dharwad_local_first.sql`. Until a dedicated `SECURITY DEFINER` deletion function is built, process verified user deletion requests manually:

1. **Verify identity** of the requester through your monitored `supportEmail`.
2. **Collect B2 storage keys** owned by the profile before deleting database rows:
   ```sql
   SELECT id, storage_key, thumbnail_storage_key
   FROM public.videos
   WHERE profile_id = (
     SELECT id FROM public.profiles WHERE clerk_user_id = '<CLERK_USER_ID>'
   );
   ```
3. **Delete the corresponding video and thumbnail objects** from the Backblaze B2 bucket (and abort any incomplete multipart uploads if present).
4. **Delete the Supabase profile** (verify FK `ON DELETE CASCADE` handles `channels`, `videos`, `comments`, `likes`, `saved_videos`, `watch_history`, and `subscriptions` cleanly — test in a rolled-back transaction first if unsure):
   ```sql
   DELETE FROM public.profiles
   WHERE clerk_user_id = '<CLERK_USER_ID>';
   ```
5. **Delete the user in Clerk Dashboard** so they can no longer sign in or recreate sessions.
6. **Confirm completion** to the requester (retaining only what legal counsel confirms must be retained for compliance/copyright logs).

---

## 5. Pre-Launch Hardening Checklist

- **Apply pending migration** `supabase/migrations/20261228000000_hubli_dharwad_local_first.sql` in Supabase SQL Editor and run its built-in verification query to confirm `authenticated` column privileges on `public.channels` and `public.videos`.
- **Verify `LOCAL_AREA_SLUGS`** in `config/hubli-dharwad.ts` using local knowledge; keep the SQL `CHECK` constraint in sync and run `config/hubli-dharwad.test.ts`.
- **Replace placeholders in `config/brand.ts`** with real legal entity name, registered Indian office address, Grievance Officer name, and monitored `supportEmail`, `copyrightEmail`, and `grievanceEmail`. See [`docs/LEGAL_TODO.md`](./LEGAL_TODO.md).
- **Set `VIEW_HASH_SECRET`** in production environment variables (the view/playback routes fail closed in production if missing).
- **Move in-memory rate limiters to a shared store** (e.g., Upstash Redis) before scaling beyond a single app instance:
  - `features/videos/rate-limit.ts`
  - `features/channels/rate-limit.ts`
  - `features/comments/rate-limit.ts`
  - `features/reports/rate-limit.ts`
