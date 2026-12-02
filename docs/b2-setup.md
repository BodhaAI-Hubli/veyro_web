# Backblaze B2 Setup & Configuration Guide

This document details the configuration required for the Backblaze B2 bucket powering VEYRO.

---

## 1. Bucket Configuration

- **Bucket Type**: Private or Public depending on CDN deployment.
- **Default Encryption**: SSE-B2 (AES-256) enabled.
- **Object Lock**: Disabled.

---

## 2. Critical Lifecycle Rules (Cost & Storage Control)

> [!IMPORTANT]
> **Abort Incomplete Multipart Uploads Lifecycle Rule**
> When users start a multipart upload that is cancelled, disconnected, or abandoned before completion, Backblaze B2 retains the uploaded 8 MB part chunks indefinitely unless an abort lifecycle rule is configured.

### Setting Up the Abort Rule in Backblaze B2:
1. Navigate to **Backblaze B2 Cloud Storage** → **Buckets**.
2. Locate the VEYRO bucket and click **Lifecycle Settings**.
3. Under **Lifecycle Rules**, add/verify the rule for multipart uploads:
   - **Days until aborting incomplete multipart uploads**: `1 day` (or 24 hours).
   - **Action**: Abort incomplete multipart uploads after **1 day**.
4. Save the lifecycle setting.

This ensures all abandoned or broken multipart upload chunks are automatically purged within 24 hours, preventing phantom storage charges.

### Purging Orphaned Thumbnails (`thumbnails/pending/`)
Thumbnails are uploaded directly by the browser to `thumbnails/pending/<profileId>/<videoId>/<uuid>.<ext>`. Only after `/api/studio/upload/[videoId]/complete` verifies size (`<= 2 MB`) and MIME (`image/jpeg`, `image/png`, `image/webp`) is the object promoted to `thumbnails/<profileId>/<videoId>/<uuid>.<ext>` and attached to the video row.

Configure a second Backblaze B2 Lifecycle Rule to clean up orphaned thumbnails from abandoned or failed uploads:
- **File prefix (`fileNamePrefix`)**: `thumbnails/pending/`
- **Days till hiding (`daysFromUploadingToHiding`)**: `1`
- **Days till deleting (`daysFromHidingToDeleting`)**: `1`

This guarantees unverified/orphaned pending thumbnails expire automatically without ever affecting verified thumbnails stored under `thumbnails/<profileId>/`.

---

## 3. CORS Rules (Cross-Origin Resource Sharing)

Direct client-side uploads (via presigned URLs in `multipart-upload.ts`) require the B2 bucket to return the `ETag` header to the browser.

In the Backblaze B2 Console, set the Bucket CORS rules:

```json
[
  {
    "corsRuleName": "VeyroWebClientUploads",
    "allowedOrigins": [
      "http://localhost:3000",
      "https://*.veyro.in",
      "https://veyro.in"
    ],
    "allowedOperations": [
      "s3_put",
      "s3_get",
      "s3_head",
      "s3_post"
    ],
    "allowedHeaders": [
      "*"
    ],
    "exposeHeaders": [
      "ETag"
    ],
    "maxAgeSeconds": 3600
  }
]
```

> [!WARNING]
> Without `exposeHeaders: ["ETag"]`, client-side XMLHttpRequest will receive `null` for `getResponseHeader("ETag")`, causing multipart uploads to fail after the first chunk.

---

## 4. Delivery & CDN Integration

- **Public Playback**: Public videos should be served through a CDN CNAME (e.g., Cloudflare via Bandwidth Alliance with Backblaze B2) pointing to the B2 bucket to eliminate egress fees.
- **Private / Unlisted Content**: Handled via temporary presigned URLs (`createVideoPlaybackUrl` in `lib/b2.ts`) with a 60-minute expiration.
