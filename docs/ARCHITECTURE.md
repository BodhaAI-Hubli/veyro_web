# VEYRO Web — Architecture Guide

This document defines the technical architecture, boundaries, and long-term maintainability rules for **VEYRO Web**.

---

## 1. Tech Stack

| Layer | Technology | Notes |
| --- | --- | --- |
| **Framework** | Next.js `16.4.2` (App Router) | `cacheComponents: true`, `partialPrefetching: true`, Turbopack, `proxy.ts` |
| **Language** | TypeScript `^5` (`strict: true`) | Zero `any` policy enforced by ESLint |
| **UI / Styling** | React `19.3.0`, Tailwind CSS `^4`, `lucide-react` | Design tokens defined via `@theme inline` in `app/globals.css`; `Plus Jakarta Sans` via `next/font/google` |
| **Package Manager** | `pnpm` (`11.20.0`) | `pnpm-lock.yaml` is the source of truth |
| **Authentication** | Clerk (`@clerk/nextjs`) | Route protection in `proxy.ts`; `<ClerkProvider>` in `app/layout.tsx` |
| **Database** | Supabase PostgreSQL (`@supabase/supabase-js`) | **Database only** — uses Clerk's native Third-Party Auth JWT (`auth.jwt()->>'sub'`), never Supabase Auth or Storage |
| **Media Storage** | Backblaze B2 (`@aws-sdk/client-s3`) | S3-compatible multipart presigned uploads & signed/CDN playback (`lib/b2.ts`) |
| **Quality & Testing** | ESLint, Prettier, Vitest, GitHub Actions | `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` |

---

## 2. Folder Structure

```text
veyro_web/
├── app/                      # Next.js App Router: pages, layouts, loading/error boundaries, API routes
│   ├── (auth)/               # Clerk sign-in & sign-up routes
│   ├── api/studio/upload/    # Backblaze B2 multipart upload API routes (protected by Clerk)
│   ├── onboarding/           # First-login profile & channel creation
│   ├── profile/              # Account hub page
│   ├── studio/               # Creator Studio workspace & upload page
│   ├── error.tsx             # Root error boundary
│   ├── loading.tsx           # Root loading skeleton
│   ├── not-found.tsx         # Global 404 page
│   ├── globals.css           # Tailwind v4 @theme design tokens & base styles
│   ├── layout.tsx            # Root layout (<ClerkProvider> + Plus Jakarta Sans)
│   └── page.tsx              # Public home feed (Server Component)
├── components/
│   ├── ui/                   # Reusable design-system primitives (Button, IconButton, Avatar, Modal, Skeleton, EmptyState, ErrorState)
│   ├── layout/               # App chrome (Header, Sidebar, MobileBottomNav, Search, Menus)
│   ├── home/                 # Home feed presentation components (VideoGrid, VideoCard, CategoryFilter, etc.)
│   ├── studio/upload/        # Multi-step upload UI (existing, scheduled for gradual feature migration)
│   └── watch/                # Video playback UI (VideoPlayer)
├── features/                 # Feature modules: domain types, services, and pure utilities
│   ├── auth/                 # Profile/onboarding types & validation patterns
│   ├── channels/             # Channel types & public channel service
│   ├── upload/               # Upload session/draft types
│   └── videos/               # Video types, public feed/search services, formatting/filtering utils
├── lib/                      # Low-level infrastructure clients (do not call directly from UI)
│   ├── supabase/             # server.ts (Clerk token), client.ts (hook), public.ts (anon)
│   ├── b2.ts                 # Backblaze B2 S3 client & presigned URL helpers
│   └── upload/               # Browser multipart upload orchestrator
├── docs/                     # Architecture, setup, and testing documentation
├── scripts/                  # Standalone operational/diagnostic scripts
├── supabase/migrations/      # Database SQL migrations
├── proxy.ts                  # Next.js 16 Clerk route protection boundary
└── .github/workflows/ci.yml  # CI pipeline (lint, typecheck, test, build)
```

---

## 3. Data Flow

All data fetching and mutations follow a strict unidirectional layering rule:

```text
UI (app/ pages & components/)
        │
        ▼
Feature Services & Utils (features/<domain>/service.ts, utils.ts)
        │
        ▼
Infrastructure Clients (lib/supabase/*, lib/b2.ts)
```

### Rules
1. **No direct Supabase queries in `app/` or `components/`.** Pages and components call typed functions exported from `features/*/service.ts` (or Server Actions / API route handlers backed by feature services).
2. **Use the right Supabase client:**
   - `publicSupabase` (`lib/supabase/public.ts`) — public unauthenticated reads only (e.g., `videos`, `channels`, `public_profiles`). Compatible with Next.js `'use cache'`.
   - `createServerSupabaseClient()` (`lib/supabase/server.ts`) — authenticated Server Components, Server Actions, and Route Handlers. Passes the Clerk session token for RLS (`auth.jwt()->>'sub'`).
   - `useSupabaseClient()` (`lib/supabase/client.ts`) — authenticated Client Component hooks only.
   - **Never** use the Supabase service role key in client code or standard app routes.
3. **Protect private profile columns:** Public pages and client code must read people only from `public_profiles` or safe `channels` projections — never select `date_of_birth`, `gender`, `country`, `first_name`, or `last_name`.

---

## 4. Feature-Based Structure & Migration Roadmap

New domain logic belongs in `features/<feature>/`:
* `types.ts` — Domain interfaces, enums, and constants (zero `any`).
* `service.ts` — Server/client data-access functions wrapping `lib/supabase/*` or API routes, using `'use cache'` + `cacheLife` where appropriate.
* `utils.ts` — Pure, framework-agnostic helper functions (fully unit-tested with Vitest).
* `index.ts` — Client-safe public barrel API for types and pure utils. Server services (`service.ts`) are imported directly (`@/features/<domain>/service`) so Client Components never accidentally bundle server-only caching/DB imports.

### Planned Future Migrations (Not Moved Yet)
To avoid disrupting the working upload and onboarding flows during the foundation phase, existing files remain in place and are scheduled for phased migration later:
1. **`features/upload/`**: Gradually relocate `lib/upload/multipart-upload.ts` and `components/studio/upload/types.ts` / `file-validation.ts` into `features/upload/` once upload UI tests are in place.
2. **`features/auth/`**: Gradually wrap `app/onboarding/actions.ts` profile/channel queries behind `features/auth/service.ts` functions.
3. **`features/channels/`**: Add `getChannelVideos`, subscription mutations, and `/channel/[handle]` route queries.
4. **`features/videos/`**: Expand `getPublicVideos` and add `getVideoById` when `/watch/[videoId]` is introduced.

---

## 5. Design System, Accessibility & Performance Rules

* **Design Tokens:** Brand colors (`--color-veyro-coral: #FF4757`, `--color-veyro-gold: #FFA502`, `--color-veyro-bg: #080F19`, `--color-veyro-surface: #1E293B`, `--color-veyro-muted: #94A3B8`), `Plus Jakarta Sans`, radii, and layout spacing live in `app/globals.css` under `@theme inline`. Use token classes (`bg-veyro-bg`, `text-veyro-coral`, etc.) instead of hardcoded hex colors.
* **UI Primitives:** Always compose from `components/ui/` (`Button`, `IconButton`, `Avatar`, `Modal`, `Skeleton`, `EmptyState`, `ErrorState`).
* **Images:** Use `next/image` with meaningful `alt` text and `sizes` attributes rather than raw `<img>` elements.
* **Accessibility:** Every icon-only button must use `IconButton` (enforcing `aria-label`) and include visible keyboard focus rings (`focus-visible:ring-2`).
* **Logging:** `console.log` is disallowed in production code (enforced by ESLint). Use `console.error` / `console.warn` only for genuine runtime diagnostics.
* **Caching:** Public read services in `features/` use `'use cache'` with `cacheLife(...)`; uncached runtime reads (auth, `cookies()`, `headers()`) must sit inside `<Suspense>` boundaries.

---

## 6. Pre-Launch Operational Notes

* **Subscription rate limiting (`features/channels/rate-limit.ts`):** Subscribe/unsubscribe mutations are limited to `10/min` and `100/day` per user using an in-memory fixed-window map (per server instance, because every subscribe triggers `notify_on_subscription`). Move this rate limiter to a shared store (such as Upstash Redis) before multi-instance production launch.
* **Subscription notification dedupe follow-up:** Currently unimplemented. Before launch, inspect live `public.notifications` columns and `public.notify_on_subscription()` in Supabase and optionally update `notify_on_subscription()` (`SECURITY DEFINER`) to skip inserting duplicate notifications when the same actor recently notified the same channel owner.
* **View & like rate limiting (`features/videos/rate-limit.ts`):** View POSTs are rate-limited in memory per cookie hash and per IP hash (using `VIEW_HASH_SECRET`), and like mutations are rate-limited per user. Because in-memory maps are per server instance, move rate limiting to a shared store (such as Upstash Redis) before multi-instance production launch.
* **Comment & report rate limiting & spam heuristics (`features/comments/rate-limit.ts`, `features/reports/rate-limit.ts`):** Comments are capped at `5/min` and `50/day` per profile, and reports at `10/day` per user, using in-memory fixed-window maps that must move to a shared store before multi-instance launch. Comment spam checks (`features/comments/utils.ts`) intentionally use generous thresholds (rejecting `10+` identical consecutive characters or `>= 15` non-whitespace characters using `<= 2` unique characters) to avoid false positives on short expressive comments like `"hahahaha"`. Additionally, revisit `notify_on_comment` volume and notification dedupe before production launch.
* **Shorts v1 deployment prerequisite (`supabase/migrations/20261219000000_shorts_v1.sql`):** Apply `20261219000000_shorts_v1.sql` to Supabase **before** deploying the Shorts v1 application code, because `/api/studio/upload/initialize`, `getPublicVideos`, `getPublicShorts`, and `getPublicShortsShelf` select and write `is_short`, `width`, and `height`. The first 7 existing videos created prior to this migration were backfilled manually via SQL.
* **Shorts automatic classification & metadata self-reporting risk:** New uploads use automatic Shorts classification with a creator `"Show in Shorts"` opt-out (`UploadStudio.tsx`). The server never accepts `is_short` from clients; `/api/studio/upload/initialize` computes `is_short = (showInShorts === true && mime === 'video/mp4' && size <= 52428800 && duration 1..60 && width/height 1..8192 && height >= width)` and rejects `showInShorts: true` on non-qualifying files. Because Veyro v1 runs without server-side FFmpeg or MP4 atom inspection, `duration_seconds`, `width`, and `height` come from the browser `<video>` metadata probe and are self-reported, bounded by the database `CHECK` constraints (`20261219000000_shorts_v1.sql`) while `file_size_bytes` and `mime_type` are verified against B2 in `/complete`. For regular videos, out-of-range or failed-probe numbers upload cleanly as `NULL`. Add server-side MP4 box parsing later if abuse occurs.
* **2 GB creator quota enforcement gap:** Today, the 2 GB per-creator storage cap (`file_size_bytes` sum where `status <> 'failed'`) is enforced only in `/api/studio/upload/initialize` and `/api/studio/upload/[videoId]/thumbnail`, not inside PostgreSQL. Before public launch, revoke direct `INSERT` on `public.videos` from `authenticated` and move draft creation behind a `SECURITY DEFINER` RPC that locks the creator profile and checks the 2 GB cap atomically.
* **Shorts viewer bandwidth note (estimate only):** Watching 20 Shorts of ~15 MB each in full corresponds to roughly **~300 MB (rough estimate)** of MP4 transfer (plus ~1–3 MB for thumbnails and API responses), depending on swipe-away timing and browser buffering. Actual CDN/storage egress billing must be verified directly against your configured Backblaze B2 / Cloudflare plan before launch.
* **Why reactions and watch progress use `SECURITY DEFINER` RPCs instead of upserts:** `@supabase/supabase-js` / PostgREST `.upsert()` sends `Prefer: resolution=merge-duplicates`, which compiles to `INSERT ... ON CONFLICT DO UPDATE SET ...` assigning every column in the payload (including immutable keys like `profile_id` and `video_id`). PostgreSQL checks column-level `UPDATE` privileges for every `SET` target, so partial column grants (such as `UPDATE (value)` on `likes` or `UPDATE (progress_seconds, last_watched_at)` on `watch_history`) fail with `42501`. Both `set_video_reaction` and `record_watch_progress` execute inside `SECURITY DEFINER` functions with `SET search_path TO 'public', 'pg_temp'` and `current_profile_id()`, avoiding table-wide `UPDATE` grants while keeping conflict handling, pause checks, and rolling caps atomic.
* **Hubli-Dharwad local-first schema & `public.channels` grant hardening (`supabase/migrations/20261228000000_hubli_dharwad_local_first.sql`):** `channels.region` stays `'dharwad'` for compatibility with the existing Karnataka district `CHECK` constraint and future multi-district expansion. `channels.area` and `videos.area` are the real local filters. `channels.featured_note` is public display copy for `/creators` — **never** store private moderation notes in it. Because `DELETE` on `public.channels` is revoked from `anon` and `authenticated`, full account deletion requires its own `SECURITY DEFINER` function.
* **Channel & Studio v2 migration (`supabase/migrations/20261229000000_channel_and_studio_v2.sql`) — prerequisite & apply-then-deploy order:**
  - **Prerequisite:** `20261228000000_hubli_dharwad_local_first.sql` is a hard prerequisite for `20261229000000_channel_and_studio_v2.sql` (though `getChannelByHandle`, `getMyChannelCustomizationData`, and `getCreatorDashboardExtras` include two-step `42703` fallbacks tolerating missing `20261228` columns too).
  - **PGRST201 apply-and-deploy order:** Adding `channels.featured_video_id` creates a **second** foreign-key relationship between `videos` and `channels`. All `videos -> channels` embeds must use the explicit hint `channels!channel_id(...)` (which works both before and after the migration). Apply `20261229000000_channel_and_studio_v2.sql` and deploy the app code with hinted embeds back to back; if PostgREST reports missing columns or RPCs after applying, run `NOTIFY pgrst, 'reload schema';` in Supabase SQL Editor.
  - **Separate public bucket for channel images:** Avatars and banners live in `B2_PUBLIC_BUCKET_NAME` under `channel-images/*` and are served strictly via `NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL + "/" + key` (no signing, no network call; immutable UUID keys with `Cache-Control: public, max-age=31536000, immutable`). Videos and thumbnails stay strictly in the private `B2_BUCKET_NAME` bucket.
