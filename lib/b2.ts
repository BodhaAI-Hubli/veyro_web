import "server-only";

import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  GetObjectCommand,
  HeadObjectCommand,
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
export const MULTIPART_PART_SIZE = 8 * 1024 * 1024; // 8MB parts
export const MAX_MULTIPART_PARTS = 10000;

const ALLOWED_VIDEO_TYPES = ["video/mp4"];

// ========================================================
// VALIDATION
// ========================================================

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

function validateUploadId(uploadId: string) {
  if (!uploadId || uploadId.length > 1024) {
    throw new Error("Invalid multipart upload ID.");
  }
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

  return getSignedUrl(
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

  return getSignedUrl(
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
}

// ========================================================
// 6. PLAYBACK URL
// ========================================================

export async function createVideoPlaybackUrl(storageKey: string) {
  validateStorageKey(storageKey);

  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: bucket,
      Key: storageKey,
    }),
    {
      expiresIn: 3600,
    },
  );
}

// ========================================================
// 7. VERIFY OBJECT
// ========================================================

export async function verifyVideoObject(storageKey: string) {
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
