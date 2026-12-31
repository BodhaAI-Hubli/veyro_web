import "server-only";

import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CopyObjectCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";

import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// ========================================================
// BACKBLAZE B2 CONFIGURATION
// ========================================================

const endpoint = process.env.B2_ENDPOINT;
const region = process.env.B2_REGION;
const bucket = process.env.B2_BUCKET_NAME;
const accessKeyId = process.env.B2_KEY_ID;
const secretAccessKey = process.env.B2_APPLICATION_KEY;

if (!endpoint || !region || !bucket || !accessKeyId || !secretAccessKey) {
  throw new Error("Backblaze B2 server configuration is incomplete.");
}

const s3 = new S3Client({
  endpoint,
  region,
  forcePathStyle: true,
  credentials: {
    accessKeyId,
    secretAccessKey,
  },
});

// ========================================================
// LIMITS
// ========================================================

export const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100MB per MVP budget rule
export const MULTIPART_PART_SIZE = 5 * 1024 * 1024; // 5MB parts (B2 S3 minimum)
export const MAX_MULTIPART_PARTS = 10000;
export const MAX_THUMBNAIL_SIZE = 2 * 1024 * 1024; // 2MB per budget/thumbnail decision
export const MAX_AVATAR_SIZE = 2 * 1024 * 1024; // 2MB channel avatar limit
export const MAX_BANNER_SIZE = 4 * 1024 * 1024; // 4MB channel banner limit
export const CHANNEL_IMAGE_CACHE_CONTROL =
  "public, max-age=31536000, immutable";

export type ChannelImageKind = "avatar" | "banner";

let cachedPublicS3: { key: string; client: S3Client } | null = null;

function getPublicChannelImageClient(): S3Client {
  const publicKeyId = process.env.B2_PUBLIC_IMAGES_KEY_ID?.trim() || "";
  const publicSecretKey =
    process.env.B2_PUBLIC_IMAGES_APPLICATION_KEY?.trim() || "";

  if (!publicKeyId && !publicSecretKey) {
    return s3;
  }

  if (!publicKeyId || !publicSecretKey) {
    throw new Error(
      "Both B2_PUBLIC_IMAGES_KEY_ID and B2_PUBLIC_IMAGES_APPLICATION_KEY must be set together, or leave both unset to fall back to B2_KEY_ID and B2_APPLICATION_KEY.",
    );
  }

  const cacheKey = `${publicKeyId}\0${publicSecretKey}`;
  if (cachedPublicS3 && cachedPublicS3.key === cacheKey) {
    return cachedPublicS3.client;
  }

  const client = new S3Client({
    endpoint,
    region,
    forcePathStyle: true,
    credentials: {
      accessKeyId: publicKeyId,
      secretAccessKey: publicSecretKey,
    },
  });

  cachedPublicS3 = { key: cacheKey, client };
  return client;
}

function getPublicChannelImageBucket(): string {
  const publicBucket = process.env.B2_PUBLIC_BUCKET_NAME?.trim();
  if (!publicBucket) {
    throw new Error(
      "B2_PUBLIC_BUCKET_NAME is required for channel image storage.",
    );
  }
  return publicBucket;
}

function assertPublicChannelImageKey(storageKey: string): void {
  validateStorageKey(storageKey);
  if (!storageKey.startsWith("channel-images/")) {
    throw new Error("Only channel-images/ keys are allowed in the public bucket.");
  }
}

const ALLOWED_VIDEO_TYPES = ["video/mp4"];
export const ALLOWED_THUMBNAIL_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

const THUMBNAIL_EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

const THUMBNAIL_FILENAME_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export function getMaxChannelImageSize(kind: ChannelImageKind): number {
  return kind === "avatar" ? MAX_AVATAR_SIZE : MAX_BANNER_SIZE;
}

export function buildPendingChannelImageKey(
  profileId: string,
  kind: ChannelImageKind,
  fileId: string,
  contentType: string,
): string {
  const ext = getThumbnailExtension(contentType);
  return `channel-images/pending/${profileId}/${kind}/${fileId}.${ext}`;
}

export function resolveVerifiedChannelImageDestination(
  pendingKey: string,
  profileId: string,
  kind: ChannelImageKind,
): string | null {
  const expectedPrefix = `channel-images/pending/${profileId}/${kind}/`;
  if (!pendingKey.startsWith(expectedPrefix)) {
    return null;
  }

  const filename = pendingKey.slice(expectedPrefix.length);
  if (!THUMBNAIL_FILENAME_PATTERN.test(filename)) {
    return null;
  }

  return `channel-images/${profileId}/${kind}/${filename}`;
}

// ========================================================
// VALIDATION
// ========================================================

export function normalizeMimeType(contentType: string): string {
  return contentType.split(";")[0].trim().toLowerCase();
}

export function isAllowedThumbnailType(contentType: string): boolean {
  return (ALLOWED_THUMBNAIL_TYPES as readonly string[]).includes(
    normalizeMimeType(contentType),
  );
}

export function getThumbnailExtension(contentType: string): string {
  const normalized = normalizeMimeType(contentType);
  const ext = THUMBNAIL_EXTENSION_MAP[normalized];
  if (!ext) {
    throw new Error("Unsupported thumbnail content type.");
  }
  return ext;
}

export function buildPendingThumbnailKey(
  profileId: string,
  videoId: string,
  fileId: string,
  contentType: string,
): string {
  const ext = getThumbnailExtension(contentType);
  return `thumbnails/pending/${profileId}/${videoId}/${fileId}.${ext}`;
}

export function resolveVerifiedThumbnailDestination(
  pendingKey: string,
  profileId: string,
  videoId: string,
): string | null {
  const expectedPrefix = `thumbnails/pending/${profileId}/${videoId}/`;
  if (!pendingKey.startsWith(expectedPrefix)) {
    return null;
  }

  const filename = pendingKey.slice(expectedPrefix.length);
  if (!THUMBNAIL_FILENAME_PATTERN.test(filename)) {
    return null;
  }

  return `thumbnails/${profileId}/${videoId}/${filename}`;
}

function validateStorageKey(storageKey: string) {
  if (
    !storageKey ||
    storageKey.startsWith("/") ||
    storageKey.includes("..") ||
    storageKey.includes("\\") ||
    storageKey.length > 1024
  ) {
    throw new Error("Invalid video storage key.");
  }
}

function validateVideoContentType(contentType: string) {
  if (!ALLOWED_VIDEO_TYPES.includes(contentType)) {
    throw new Error("Unsupported video content type.");
  }
}

function validateThumbnailContentType(contentType: string) {
  if (!isAllowedThumbnailType(contentType)) {
    throw new Error("Unsupported thumbnail content type.");
  }
}

function validateUploadId(uploadId: string) {
  if (!uploadId || uploadId.length > 1024) {
    throw new Error("Invalid multipart upload ID.");
  }
}

export function rewritePresignedUrlForProxy(
  signedUrl: string,
  kind: "upload" | "playback",
): string {
  if (kind === "playback" && process.env.B2_PROXY_PLAYBACK !== "true") {
    return signedUrl;
  }

  const proxyBase = process.env.B2_PROXY_BASE_URL?.trim();
  if (!proxyBase) {
    return signedUrl;
  }

  let parsedProxy: URL;
  let parsedSigned: URL;
  try {
    parsedProxy = new URL(proxyBase);
    parsedSigned = new URL(signedUrl);
  } catch {
    return signedUrl;
  }

  if (parsedProxy.protocol !== "https:" && parsedProxy.protocol !== "http:") {
    return signedUrl;
  }

  const pathAndQuery = signedUrl.slice(parsedSigned.origin.length);
  return `${parsedProxy.origin}${pathAndQuery}`;
}

// ========================================================
// 1. CREATE MULTIPART UPLOAD
// ========================================================

export async function createVideoMultipartUpload(
  storageKey: string,
  contentType: string,
) {
  validateStorageKey(storageKey);
  validateVideoContentType(contentType);

  const result = await s3.send(
    new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: storageKey,
      ContentType: contentType,
    }),
  );

  if (!result.UploadId) {
    throw new Error("B2 did not return a multipart upload ID.");
  }

  return result.UploadId;
}

// ========================================================
// 2. CREATE SIGNED PART URL
// ========================================================

export async function createVideoPartUploadUrl(
  storageKey: string,
  uploadId: string,
  partNumber: number,
) {
  validateStorageKey(storageKey);
  validateUploadId(uploadId);

  if (
    !Number.isInteger(partNumber) ||
    partNumber < 1 ||
    partNumber > MAX_MULTIPART_PARTS
  ) {
    throw new Error("Invalid multipart part number.");
  }

  const signedUrl = await getSignedUrl(
    s3,
    new UploadPartCommand({
      Bucket: bucket,
      Key: storageKey,
      UploadId: uploadId,
      PartNumber: partNumber,
    }),
    {
      expiresIn: 600,
    },
  );

  return rewritePresignedUrlForProxy(signedUrl, "upload");
}

export interface UploadedPartInfo {
  PartNumber: number;
  ETag: string;
  Size: number;
}

// ========================================================
// 2b. LIST UPLOADED PARTS (FOR RESUME)
// ========================================================

export async function listUploadedVideoParts(
  storageKey: string,
  uploadId: string,
): Promise<UploadedPartInfo[]> {
  validateStorageKey(storageKey);
  validateUploadId(uploadId);

  const parts: UploadedPartInfo[] = [];
  let partNumberMarker: string | undefined;

  while (true) {
    const response = await s3.send(
      new ListPartsCommand({
        Bucket: bucket,
        Key: storageKey,
        UploadId: uploadId,
        MaxParts: 1000,
        ...(partNumberMarker ? { PartNumberMarker: partNumberMarker } : {}),
      }),
    );

    for (const part of response.Parts ?? []) {
      if (
        typeof part.PartNumber === "number" &&
        Number.isInteger(part.PartNumber) &&
        part.PartNumber >= 1 &&
        typeof part.ETag === "string" &&
        part.ETag.length > 0
      ) {
        parts.push({
          PartNumber: part.PartNumber,
          ETag: part.ETag,
          Size: typeof part.Size === "number" ? part.Size : 0,
        });
      }
    }

    if (!response.IsTruncated || !response.NextPartNumberMarker) {
      break;
    }

    partNumberMarker = String(response.NextPartNumberMarker);
  }

  return parts.sort((a, b) => a.PartNumber - b.PartNumber);
}

// ========================================================
// 3. COMPLETE MULTIPART UPLOAD
// ========================================================

export async function completeVideoMultipartUpload(
  storageKey: string,
  uploadId: string,
  parts: { PartNumber: number; ETag: string }[],
) {
  validateStorageKey(storageKey);
  validateUploadId(uploadId);

  if (!parts.length || parts.length > MAX_MULTIPART_PARTS) {
    throw new Error("Invalid multipart completion request.");
  }

  const sortedParts = [...parts].sort((a, b) => a.PartNumber - b.PartNumber);

  const seen = new Set<number>();

  for (const part of sortedParts) {
    if (
      !Number.isInteger(part.PartNumber) ||
      part.PartNumber < 1 ||
      part.PartNumber > MAX_MULTIPART_PARTS ||
      typeof part.ETag !== "string" ||
      !part.ETag ||
      seen.has(part.PartNumber)
    ) {
      throw new Error("Invalid multipart part information.");
    }

    seen.add(part.PartNumber);
  }

  return s3.send(
    new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: storageKey,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: sortedParts,
      },
    }),
  );
}

// ========================================================
// 4. ABORT MULTIPART UPLOAD
// ========================================================

export async function abortVideoMultipartUpload(
  storageKey: string,
  uploadId: string,
) {
  validateStorageKey(storageKey);
  validateUploadId(uploadId);

  await s3.send(
    new AbortMultipartUploadCommand({
      Bucket: bucket,
      Key: storageKey,
      UploadId: uploadId,
    }),
  );
}

// ========================================================
// 5. LEGACY SINGLE-PUT UPLOAD
// ========================================================

export async function createVideoUploadUrl(
  storageKey: string,
  contentType: string,
) {
  validateStorageKey(storageKey);
  validateVideoContentType(contentType);

  const signedUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: bucket,
      Key: storageKey,
      ContentType: contentType,
    }),
    {
      expiresIn: 600,
    },
  );

  return rewritePresignedUrlForProxy(signedUrl, "upload");
}

// ========================================================
// 6. PLAYBACK URL
// ========================================================

export async function createVideoPlaybackUrl(storageKey: string) {
  validateStorageKey(storageKey);

  const signedUrl = await getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: bucket,
      Key: storageKey,
    }),
    {
      expiresIn: 3600,
    },
  );

  return rewritePresignedUrlForProxy(signedUrl, "playback");
}

// ========================================================
// 7. VERIFY & MANAGE OBJECTS
// ========================================================

async function headStorageObject(storageKey: string) {
  validateStorageKey(storageKey);

  const result = await s3.send(
    new HeadObjectCommand({
      Bucket: bucket,
      Key: storageKey,
    }),
  );

  return {
    exists: true,
    contentLength: result.ContentLength ?? null,
    contentType: result.ContentType ?? null,
  };
}

export async function verifyVideoObject(storageKey: string) {
  return headStorageObject(storageKey);
}

// ========================================================
// 8. THUMBNAIL UPLOAD, PROMOTION & PLAYBACK
// ========================================================

export async function createThumbnailUploadUrl(
  storageKey: string,
  contentType: string,
) {
  validateStorageKey(storageKey);
  const normalizedType = normalizeMimeType(contentType);
  validateThumbnailContentType(normalizedType);

  const signedUrl = await getSignedUrl(
    s3,
    new PutObjectCommand({
      Bucket: bucket,
      Key: storageKey,
      ContentType: normalizedType,
    }),
    {
      expiresIn: 600,
    },
  );

  return rewritePresignedUrlForProxy(signedUrl, "upload");
}

export async function verifyThumbnailObject(storageKey: string) {
  return headStorageObject(storageKey);
}

export async function promoteThumbnailObject(
  pendingKey: string,
  destinationKey: string,
) {
  validateStorageKey(pendingKey);
  validateStorageKey(destinationKey);

  await s3.send(
    new CopyObjectCommand({
      Bucket: bucket,
      Key: destinationKey,
      CopySource: encodeURI(`${bucket}/${pendingKey}`),
    }),
  );

  await deleteStorageObject(pendingKey).catch((error) => {
    console.warn("[VEYRO] Pending thumbnail cleanup failed:", error);
  });
}

export async function deleteStorageObject(storageKey: string) {
  validateStorageKey(storageKey);

  await s3.send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: storageKey,
    }),
  );
}

export async function createThumbnailPlaybackUrl(storageKey: string) {
  validateStorageKey(storageKey);

  const signedUrl = await getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: bucket,
      Key: storageKey,
    }),
    {
      expiresIn: 3600,
    },
  );

  return rewritePresignedUrlForProxy(signedUrl, "playback");
}

// ========================================================
// 9. CHANNEL IMAGE UPLOAD, MAGIC-BYTE READ, PROMOTION & DELETE
//    Stored ONLY in the separate PUBLIC bucket (B2_PUBLIC_BUCKET_NAME).
//    Videos and thumbnails remain strictly in B2_BUCKET_NAME.
//    Image URLs are built purely from NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL (no signing).
// ========================================================

export async function createChannelImageUploadUrl(
  storageKey: string,
  contentType: string,
  contentLength?: number,
) {
  assertPublicChannelImageKey(storageKey);
  validateThumbnailContentType(contentType);
  const normalizedType = normalizeMimeType(contentType);
  const publicBucket = getPublicChannelImageBucket();

  const commandInput: {
    Bucket: string;
    Key: string;
    ContentType: string;
    CacheControl: string;
    ContentLength?: number;
  } = {
    Bucket: publicBucket,
    Key: storageKey,
    ContentType: normalizedType,
    CacheControl: CHANNEL_IMAGE_CACHE_CONTROL,
  };

  if (
    typeof contentLength === "number" &&
    Number.isSafeInteger(contentLength) &&
    contentLength > 0
  ) {
    commandInput.ContentLength = contentLength;
  }

  const signedUrl = await getSignedUrl(
    getPublicChannelImageClient(),
    new PutObjectCommand(commandInput),
    { expiresIn: 600 },
  );

  return rewritePresignedUrlForProxy(signedUrl, "upload");
}

export async function verifyChannelImageObject(storageKey: string) {
  assertPublicChannelImageKey(storageKey);
  const publicBucket = getPublicChannelImageBucket();

  try {
    const result = await getPublicChannelImageClient().send(
      new HeadObjectCommand({
        Bucket: publicBucket,
        Key: storageKey,
      }),
    );

    return {
      exists: true,
      contentLength:
        typeof result.ContentLength === "number" ? result.ContentLength : null,
      contentType:
        typeof result.ContentType === "string" ? result.ContentType : null,
    };
  } catch (error) {
    const meta = error as {
      name?: string;
      $metadata?: { httpStatusCode?: number };
    };
    if (
      meta?.name === "NotFound" ||
      meta?.name === "NoSuchKey" ||
      meta?.$metadata?.httpStatusCode === 404
    ) {
      return {
        exists: false,
        contentLength: null,
        contentType: null,
      };
    }

    throw error;
  }
}

/** Read up to the first `byteCount` bytes of a stored channel image for magic-byte inspection. */
export async function readStorageObjectHeaderBytes(
  storageKey: string,
  byteCount = 12,
): Promise<Uint8Array> {
  assertPublicChannelImageKey(storageKey);
  const publicBucket = getPublicChannelImageBucket();
  const safeCount = Math.max(4, Math.min(64, Math.floor(byteCount)));

  const result = await getPublicChannelImageClient().send(
    new GetObjectCommand({
      Bucket: publicBucket,
      Key: storageKey,
      Range: `bytes=0-${safeCount - 1}`,
    }),
  );

  if (!result.Body) {
    return new Uint8Array(0);
  }

  const body = result.Body as {
    transformToByteArray?: () => Promise<Uint8Array>;
  };

  if (typeof body.transformToByteArray === "function") {
    const bytes = await body.transformToByteArray();
    return bytes.slice(0, safeCount);
  }

  return new Uint8Array(0);
}

export async function deleteChannelImageObject(storageKey: string) {
  assertPublicChannelImageKey(storageKey);
  const publicBucket = getPublicChannelImageBucket();

  await getPublicChannelImageClient().send(
    new DeleteObjectCommand({
      Bucket: publicBucket,
      Key: storageKey,
    }),
  );
}

export async function promoteChannelImageObject(
  pendingKey: string,
  destinationKey: string,
  contentType?: string,
) {
  assertPublicChannelImageKey(pendingKey);
  assertPublicChannelImageKey(destinationKey);
  const publicBucket = getPublicChannelImageBucket();

  const copyInput: {
    Bucket: string;
    Key: string;
    CopySource: string;
    CacheControl?: string;
    ContentType?: string;
    MetadataDirective?: "REPLACE";
  } = {
    Bucket: publicBucket,
    Key: destinationKey,
    CopySource: encodeURI(`${publicBucket}/${pendingKey}`),
  };

  if (contentType) {
    validateThumbnailContentType(contentType);
    copyInput.MetadataDirective = "REPLACE";
    copyInput.ContentType = normalizeMimeType(contentType);
    copyInput.CacheControl = CHANNEL_IMAGE_CACHE_CONTROL;
  } else {
    copyInput.MetadataDirective = "REPLACE";
    copyInput.CacheControl = CHANNEL_IMAGE_CACHE_CONTROL;
  }

  await getPublicChannelImageClient().send(new CopyObjectCommand(copyInput));

  await deleteChannelImageObject(pendingKey).catch((error) => {
    console.warn("[VEYRO] Pending channel image cleanup failed:", error);
  });
}
