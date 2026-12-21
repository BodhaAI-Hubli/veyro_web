export const SHORT_MAX_DURATION_SECONDS = 60;
export const MAX_VIDEO_DURATION_SECONDS = 86_400;
export const SHORT_MAX_SIZE_BYTES = 50 * 1024 * 1024; // 50 MB
export const REGULAR_MAX_SIZE_BYTES = 100 * 1024 * 1024; // 100 MB
export const MIN_VIDEO_DIMENSION_PX = 1;
export const MAX_VIDEO_DIMENSION_PX = 8192;
export const METADATA_PROBE_TIMEOUT_MS = 8_000;

export interface ProbedVideoMetadata {
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
}

export type ShortEligibilityInput = {
  fileSizeBytes: number;
  mimeType: string;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
};

/**
 * Clamp an untrusted optional integer into `[min, max]`, returning `null`
 * whenever absent, non-integer, or out of range (used for non-Short uploads).
 */
export function normalizeOptionalIntInRange(
  value: unknown,
  min: number,
  max: number,
): number | null {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  ) {
    return null;
  }
  return value;
}

/**
 * Normalize raw HTMLVideoElement metadata into database-safe integers or null.
 */
export function normalizeProbedVideoMetadata(
  durationRaw: number,
  widthRaw: number,
  heightRaw: number,
): ProbedVideoMetadata {
  const durationSeconds =
    Number.isFinite(durationRaw) && durationRaw > 0
      ? Math.max(1, Math.min(MAX_VIDEO_DURATION_SECONDS, Math.round(durationRaw)))
      : null;

  const width =
    Number.isFinite(widthRaw) &&
    widthRaw >= MIN_VIDEO_DIMENSION_PX &&
    widthRaw <= MAX_VIDEO_DIMENSION_PX
      ? Math.round(widthRaw)
      : null;

  const height =
    Number.isFinite(heightRaw) &&
    heightRaw >= MIN_VIDEO_DIMENSION_PX &&
    heightRaw <= MAX_VIDEO_DIMENSION_PX
      ? Math.round(heightRaw)
      : null;

  return { durationSeconds, width, height };
}

/**
 * Validate whether a video meets Shorts v1 rules:
 * MP4, <= 50 MB, 1..60s duration, positive dimensions with height >= width.
 */
export function validateShortEligibility(
  input: ShortEligibilityInput,
): { ok: true } | { ok: false; message: string } {
  const normalizedMime = input.mimeType.split(";")[0].trim().toLowerCase();
  if (normalizedMime !== "video/mp4") {
    return {
      ok: false,
      message: "Shorts must be H.264 MP4 files.",
    };
  }

  if (
    !Number.isSafeInteger(input.fileSizeBytes) ||
    input.fileSizeBytes <= 0 ||
    input.fileSizeBytes > SHORT_MAX_SIZE_BYTES
  ) {
    return {
      ok: false,
      message: "Shorts cannot exceed 50 MB.",
    };
  }

  if (
    input.durationSeconds === null ||
    !Number.isInteger(input.durationSeconds) ||
    input.durationSeconds < 1 ||
    input.durationSeconds > SHORT_MAX_DURATION_SECONDS
  ) {
    return {
      ok: false,
      message:
        "Shorts must be between 1 and 60 seconds long (and readable by your browser as H.264 MP4).",
    };
  }

  if (
    input.width === null ||
    input.height === null ||
    !Number.isInteger(input.width) ||
    !Number.isInteger(input.height) ||
    input.width < MIN_VIDEO_DIMENSION_PX ||
    input.width > MAX_VIDEO_DIMENSION_PX ||
    input.height < MIN_VIDEO_DIMENSION_PX ||
    input.height > MAX_VIDEO_DIMENSION_PX
  ) {
    return {
      ok: false,
      message:
        "Could not read video dimensions. Export as H.264 MP4 to qualify for Shorts.",
    };
  }

  if (input.height < input.width) {
    return {
      ok: false,
      message:
        "Shorts must be vertical or square (height must be at least width, e.g. 9:16 or 1:1).",
    };
  }

  return { ok: true };
}

/**
 * Server-side Short classification with creator opt-out:
 * - `showInShorts` must be strictly `true` (missing/non-boolean defaults to `false`).
 * - If `showInShorts === true` on a non-qualifying file, rejects with an error.
 * - `isShort` is derived ONLY here from validated numbers, never trusted from client `is_short`.
 */
export function resolveServerShortClassification(input: {
  rawShowInShorts: unknown;
  fileSizeBytes: number;
  mimeType: string;
  durationSeconds: number | null;
  width: number | null;
  height: number | null;
}):
  | { ok: true; isShort: boolean }
  | { ok: false; message: string } {
  const showInShorts = input.rawShowInShorts === true;
  if (!showInShorts) {
    return { ok: true, isShort: false };
  }

  const check = validateShortEligibility({
    fileSizeBytes: input.fileSizeBytes,
    mimeType: input.mimeType,
    durationSeconds: input.durationSeconds,
    width: input.width,
    height: input.height,
  });

  if (!check.ok) {
    return check;
  }

  return { ok: true, isShort: true };
}

/**
 * Read duration, width, and height from a local video File using a hidden <video>
 * element with an 8-second timeout. Returns nulls on failure so standard videos can proceed.
 */
export async function probeVideoFileMetadata(
  videoFile: File,
  timeoutMs = METADATA_PROBE_TIMEOUT_MS,
): Promise<ProbedVideoMetadata> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return { durationSeconds: null, width: null, height: null };
  }

  const objectUrl = URL.createObjectURL(videoFile);

  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new Error("Timed out reading video metadata."));
      }, timeoutMs);

      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error("Could not decode video metadata."));
      };
    });

    return normalizeProbedVideoMetadata(
      video.duration,
      video.videoWidth,
      video.videoHeight,
    );
  } catch {
    return { durationSeconds: null, width: null, height: null };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
