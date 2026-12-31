# Backblaze B2 Setup & Configuration Guide

This document details the configuration required for the Backblaze B2 bucket powering VEYRO.

---

## 1. Bucket Configuration (Two Separate Buckets)

- **Private Media Bucket (`B2_BUCKET_NAME`)**: Stores **videos** (`videos/*`) and **video thumbnails** (`thumbnails/*`) only. Keep this bucket **Private**.
- **Public Channel Image Bucket (`B2_PUBLIC_BUCKET_NAME`)**: Stores **channel avatars and banners** (`channel-images/*`) only. Set this bucket to **Public** and expose it through `NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL` (no trailing slash). **Never** store videos or thumbnails in the public bucket.
- **Optional Dedicated Public Images Key**: Provide `B2_PUBLIC_IMAGES_KEY_ID` and `B2_PUBLIC_IMAGES_APPLICATION_KEY` (server-side only — never prefix with `NEXT_PUBLIC_`) to isolate `B2_PUBLIC_BUCKET_NAME` from the private video bucket key. If both are unset, channel image helpers fall back to `B2_KEY_ID` / `B2_APPLICATION_KEY`. Private video and thumbnail operations always use `B2_KEY_ID` / `B2_APPLICATION_KEY`.
- **Channel Image Cache-Control**: Channel image keys are immutable UUID filenames (`channel-images/<profileId>/(avatar|banner)/<uuid>.(jpg|png|webp)`). Both presigned uploads and promoted copies set `Cache-Control: public, max-age=31536000, immutable`.
- **Default Encryption**: SSE-B2 (AES-256) enabled.
- **Object Lock**: Disabled.

---

## 2. Critical Lifecycle Rules (Cost & Storage Control)

> [!IMPORTANT]
> **Abort Incomplete Multipart Uploads Lifecycle Rule**
> When users start a multipart upload that is cancelled, disconnected, or abandoned before completion, Backblaze B2 retains the uploaded 5 MB part chunks indefinitely unless an abort lifecycle rule is configured.

### Setting Up the Abort Rule in Backblaze B2:
1. Navigate to **Backblaze B2 Cloud Storage** → **Buckets**.
2. Locate the VEYRO bucket and click **Lifecycle Settings**.
3. Under **Lifecycle Rules**, add/verify the rule for multipart uploads:
   - **Days until aborting incomplete multipart uploads**: `1 day` (or 24 hours).
   - **Action**: Abort incomplete multipart uploads after **1 day**.
4. Save the lifecycle setting.

This ensures all abandoned or broken multipart upload chunks are automatically purged within 24 hours, preventing phantom storage charges.

### Stale Database Draft Cleanup (`cleanup_stale_upload_drafts`)
- Multipart uploads use **5 MB** parts (B2's S3 API minimum) and can resume from B2 `ListParts` for up to 24 hours.
- After 24 hours, `supabase/migrations/20261203000000_upload_abort_and_stale_draft_cleanup.sql` marks stale `draft` videos and untouched `initiated` upload sessions as `failed` / `aborted` (while skipping any draft updated within the last 24 hours and never modifying `ready` videos), freeing the 2 GB creator cap.
- If `pg_cron` is enabled in Supabase (**Database → Extensions → `pg_cron`**), it schedules automatically at `03:00 UTC` daily; otherwise invoke `SELECT * FROM public.cleanup_stale_upload_drafts();` from the Supabase SQL Editor or via an external GitHub Actions cron calling a Supabase Edge Function.

### Purging Orphaned Thumbnails (`thumbnails/pending/`)
Thumbnails are uploaded directly by the browser to `thumbnails/pending/<profileId>/<videoId>/<uuid>.<ext>`. Only after `/api/studio/upload/[videoId]/complete` verifies size (`<= 2 MB`) and MIME (`image/jpeg`, `image/png`, `image/webp`) is the object promoted to `thumbnails/<profileId>/<videoId>/<uuid>.<ext>` and attached to the video row.

Configure a second Backblaze B2 Lifecycle Rule to clean up orphaned thumbnails from abandoned or failed uploads:
- **File prefix (`fileNamePrefix`)**: `thumbnails/pending/`
- **Days till hiding (`daysFromUploadingToHiding`)**: `1`
- **Days till deleting (`daysFromHidingToDeleting`)**: `1`

This guarantees unverified/orphaned pending thumbnails expire automatically without ever affecting verified thumbnails stored under `thumbnails/<profileId>/`.

### Purging Orphaned Channel Images (`channel-images/pending/` — Public Bucket)
Channel avatars and banners upload directly by the browser to `channel-images/pending/<profileId>/(avatar|banner)/<uuid>.<ext>` in the **public** bucket (`B2_PUBLIC_BUCKET_NAME`). Only after `/api/studio/channel/image/complete` verifies size (`<= 2 MB` avatar, `<= 4 MB` banner), MIME (`image/jpeg`, `image/png`, `image/webp`), and magic bytes is the object promoted to `channel-images/<profileId>/(avatar|banner)/<uuid>.<ext>` with `Cache-Control: public, max-age=31536000, immutable`.

Configure a Lifecycle Rule on the **public** channel-images bucket (`B2_PUBLIC_BUCKET_NAME`) to purge abandoned uploads:
- **File prefix (`fileNamePrefix`)**: `channel-images/pending/`
- **Days till hiding (`daysFromUploadingToHiding`)**: `1`
- **Days till deleting (`daysFromHidingToDeleting`)**: `1`

This ensures unverified/abandoned pending images expire automatically without affecting live avatars or banners under `channel-images/<profileId>/`.

---

## 3. CORS Rules (Cross-Origin Resource Sharing)

Do **not** edit bucket CORS rules manually in the Backblaze B2 dashboard. CORS configuration is version-controlled in `infra/b2-cors.dev.json` and `infra/b2-cors.prod.json`, and applied using `scripts/apply-b2-cors.mjs` (via the Backblaze B2 Native API `b2_list_buckets` and `b2_update_bucket`).

### Separate Buckets for Dev and Prod
- **Dev** and **Prod** must always use **separate Backblaze B2 buckets** (e.g., `B2_BUCKET_NAME` / `B2_BUCKET_NAME_DEV` for development and `B2_BUCKET_NAME_PROD` for production).
- Never add `http://localhost:3000` or wildcard `*` origins to `infra/b2-cors.prod.json`. `scripts/apply-b2-cors.mjs` validates origins strictly and refuses `--apply` on `prod` while `*` or `REPLACE-WITH-PRODUCTION-DOMAIN` is present.

### Why Each CORS Setting Is Needed
- **`allowedOperations: ["s3_put", "s3_get", "s3_head"]`**: VEYRO uploads video chunks and thumbnails directly from the browser using presigned S3-compatible URLs (`@aws-sdk/client-s3`), not native `b2_upload_file` calls. B2 requires the `s3_*` operation names (`s3_put` for chunk/thumbnail PUTs, `s3_get` for media reads, `s3_head` for metadata checks).
- **`allowedHeaders: ["*"]`**: Allows signed S3 request headers (`Content-Type`, `x-amz-*`, etc.) sent during browser `OPTIONS` preflight and `PUT` uploads.
- **`exposeHeaders: ["ETag"]`**: Without exposing `ETag`, browser `XMLHttpRequest.getResponseHeader("ETag")` returns `null` after each chunk `PUT`, causing multipart upload completion to fail.
- **`allowedOrigins` exact-origin matching**: B2 matches origins strictly by **scheme + hostname + port** with no trailing slash or path (e.g. `http://localhost:3000` does not match `https://localhost:3000`, `http://localhost:3000/`, or `http://127.0.0.1:3000`).
- **`maxAgeSeconds: 3600`**: Caches preflight `OPTIONS` responses for 1 hour to reduce latency on slow mobile networks.

### Managing CORS with `pnpm` Scripts
```bash
# Private media bucket (B2_BUCKET_NAME — videos & thumbnails)
pnpm cors:show          # Read-only: print current private bucket corsRules
pnpm cors:plan:dev      # Dry-run diff against infra/b2-cors.dev.json
pnpm cors:apply:dev     # Apply infra/b2-cors.dev.json to the dev private bucket
pnpm cors:plan:prod     # Dry-run diff against infra/b2-cors.prod.json
pnpm cors:apply:prod    # Apply infra/b2-cors.prod.json to the prod private bucket

# Public channel-images bucket (B2_PUBLIC_BUCKET_NAME — avatars & banners)
node scripts/apply-b2-cors.mjs --show --bucket public
node scripts/apply-b2-cors.mjs dev --bucket public
node scripts/apply-b2-cors.mjs dev --bucket public --apply
node scripts/apply-b2-cors.mjs prod --bucket public
node scripts/apply-b2-cors.mjs prod --bucket public --apply
```
Public bucket CORS configs live in `infra/b2-cors.public.dev.json` and `infra/b2-cors.public.prod.json` (falling back to `infra/b2-cors.<env>.json` if absent). Keep `allowedHeaders: ["*"]` so browsers can send `Content-Type` and `Cache-Control` on presigned PUTs, and `allowedOperations: ["s3_put", "s3_get", "s3_head"]`.

### Application Key Permissions (Separate Admin/CORS Key)
- Your runtime server upload key (`B2_KEY_ID` / `B2_APPLICATION_KEY`) should only need file capabilities (`listFiles`, `readFiles`, `writeFiles`, `deleteFiles`).
- Reading and updating bucket CORS rules requires **`listBuckets`** (for `cors:show` and `cors:plan:*`) and **`writeBuckets`** (for `cors:apply:*`).
- Create a dedicated, separate B2 Application Key for bucket CORS administration and provide it via `B2_CORS_KEY_ID` and `B2_CORS_APPLICATION_KEY` in `.env.local` (or CI secrets) when running `cors:*` scripts. Keep the runtime upload key least-privilege.

### Temporarily Adding a Phone Tunnel Origin (Mobile Testing)
When testing mobile uploads on a real phone via a tunnel (e.g., Cloudflare Tunnel or ngrok):
1. Temporarily add the exact tunnel origin (scheme + host, no trailing slash, e.g. `"https://abc-123.trycloudflare.com"`) to `allowedOrigins` in `infra/b2-cors.dev.json`.
2. Run `pnpm cors:plan:dev`, verify the diff, then run `pnpm cors:apply:dev`.
3. Once mobile testing finishes, remove the temporary tunnel origin from `infra/b2-cors.dev.json` and re-run `pnpm cors:apply:dev` so you do not commit ephemeral URLs.

### CORS Troubleshooting

| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| **403 on preflight (`OPTIONS`)** | Missing/wrong `allowedOrigins` (scheme, port, or `127.0.0.1` vs `localhost`), or key/presign signature mismatch before preflight | Check browser origin matches `infra/b2-cors.<env>.json` exact scheme + host + port; run `pnpm cors:plan:dev` & `pnpm cors:apply:dev`. |
| **CORS error on `PUT`** | Missing `s3_put` in `allowedOperations`, or `allowedHeaders` missing `Content-Type` / `"*"`, or cached stale preflight | Ensure `allowedOperations` includes `"s3_put"` and `allowedHeaders` includes `"*"`; hard-reload browser after applying rules. |
| **Parts upload (`200`), but `complete` fails** | `exposeHeaders` missing `"ETag"`, so `xhr.getResponseHeader("ETag")` is `null` in the browser | Verify `"ETag"` is in `exposeHeaders` via `pnpm cors:show`, apply rules, and retry after preflight cache (`maxAgeSeconds`) clears. |

---

## 4. Delivery & CDN Integration

- **Public Playback**: Public videos should be served through a CDN CNAME (e.g., Cloudflare via Bandwidth Alliance with Backblaze B2) pointing to the B2 bucket to eliminate egress fees.
- **Private / Unlisted Content**: Handled via temporary presigned URLs (`createVideoPlaybackUrl` in `lib/b2.ts`) with a 60-minute expiration.

---

## 5. Cloudflare B2 Upload Proxy (Fixing Jio / Indian Mobile DNS & Routing)

Some Indian mobile ISPs (such as Jio) fail to resolve or reach `*.backblazeb2.com` from the browser. `infra/cloudflare-b2-proxy/` deploys a lightweight **presigned URL passthrough Worker** on Cloudflare (no Backblaze keys stored in Cloudflare) so browsers upload to a Cloudflare hostname while SigV4 signatures and `Host` headers remain valid against `B2_ENDPOINT`.

### Step 1: Install Wrangler & Log In to Cloudflare
```bash
pnpm add -g wrangler   # or use: pnpm dlx wrangler
wrangler login
```

### Step 2: Configure Worker Vars (`infra/cloudflare-b2-proxy/wrangler.toml`)
1. Set `B2_ORIGIN_HOST` to your B2 S3 hostname without `https://` (e.g. `s3.us-west-004.backblazeb2.com`).
2. Set `B2_BUCKET_NAME` to match `B2_BUCKET_NAME` (e.g. `veyro-media`).
3. Set `ALLOWED_ORIGINS` as a comma-separated list of **exact** origins (never use `*`):
   - Dev + mobile tunnel example:
     `ALLOWED_ORIGINS = "http://localhost:3000,https://your-tunnel.trycloudflare.com"`
   - Production example:
     `ALLOWED_ORIGINS = "https://veyro.in,https://www.veyro.in"`

### Step 3: Deploy the Worker (`workers.dev` and Custom Domain)
- **Quick dev deploy (`*.workers.dev`):**
  ```bash
  cd infra/cloudflare-b2-proxy
  wrangler deploy
  ```
  Wrangler prints your live URL, e.g. `https://veyro-b2-proxy.<your-subdomain>.workers.dev`.
- **Production custom domain (recommended — avoids any ISP throttling on `.workers.dev`):**
  1. In `infra/cloudflare-b2-proxy/wrangler.toml`, uncomment `routes` (e.g. `pattern = "upload.veyro.in/*"`, `zone_name = "veyro.in"`) or attach a **Custom Domain** in **Cloudflare Dashboard → Workers & Pages → `veyro-b2-proxy` → Settings → Domains & Routes**.
  2. Re-run `wrangler deploy`.

### Step 4: Configure Next.js Environment (`.env.local`)
1. Set `B2_PROXY_BASE_URL` to your Worker origin (no trailing slash):
   - Dev: `B2_PROXY_BASE_URL=https://veyro-b2-proxy.<your-subdomain>.workers.dev`
   - Prod: `B2_PROXY_BASE_URL=https://upload.veyro.in`
2. Leave `B2_PROXY_PLAYBACK=false` by default (re-writing applies only to upload URLs). Set `B2_PROXY_PLAYBACK=true` only if you also want signed playback/thumbnail `GET` URLs routed through the Worker.
3. Restart `pnpm dev` (or redeploy Next.js).

### Step 5: Test from a Phone on Jio
1. Start your local tunnel to Next.js (e.g. `cloudflared tunnel --url http://localhost:3000`) and ensure that tunnel origin is included in the Worker's `ALLOWED_ORIGINS` (re-deploy with `wrangler deploy` after updating `wrangler.toml`).
2. Open the tunnel URL on a Jio mobile phone over 4G/5G (Wi-Fi off) and navigate to `/studio/upload`.
3. Select a small MP4 (e.g. 8–15 MB) and upload:
   - Verify the upload progresses past `0%` using 5 MB chunks and completes as `Ready`.
   - Confirm in remote browser DevTools / logs that upload `PUT` requests hit your `B2_PROXY_BASE_URL` hostname and **never** connect to `*.backblazeb2.com`.
4. When done testing, remove the temporary tunnel origin from `ALLOWED_ORIGINS` and re-run `wrangler deploy`.

---

## 6. TODO: B2 Orphan Reconciliation (Scheduled Cleanup)

Because `DELETE /api/studio/videos/[videoId]` removes the Supabase `videos` row via `delete_creator_video` **before** running best-effort B2 `DeleteObject` cleanup (so a transient B2 failure never breaks or leaves a broken DB row behind), a failed `DeleteObject` call can leave an unreferenced MP4 (`videos/<profileId>/<uuid>`) or thumbnail (`thumbnails/<profileId>/<videoId>/...`) behind in Backblaze B2.

- **Cost risk:** Under our ~Rs 2,000/month MVP budget, orphaned 100 MB video objects still consume paid B2 storage and are no longer tracked in the creator's 2 GB DB quota (`videos.file_size_bytes`).
- **Planned future job (not yet built):** Add a scheduled reconciliation script (run weekly/daily via GitHub Actions or admin CLI using `B2_KEY_ID` + `SUPABASE_SERVICE_ROLE_KEY` in CI secrets only) that lists keys under `videos/` and `thumbnails/` (older than e.g. 24 hours so active uploads aren't touched), checks whether each `storage_key` / `thumbnail_storage_key` exists in Supabase `public.videos`, and deletes unmatched orphaned objects from B2.
