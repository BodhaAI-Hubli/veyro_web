export type DetectedImageMime = "image/jpeg" | "image/png" | "image/webp";

let warnedMissingChannelImageBase = false;

/** Reset warn-once flag (for unit tests only). */
export function resetChannelImageWarningForTests(): void {
  warnedMissingChannelImageBase = false;
}

/**
 * Inspect leading file bytes (magic bytes) to verify real image format.
 * Rejects spoofed MIME types such as HTML, SVG, scripts, or executables.
 */
export function detectImageMimeFromMagicBytes(
  bytes: Uint8Array,
): DetectedImageMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return "image/webp";
  }

  return null;
}

function getChannelImageBaseUrl(): string | null {
  const raw = process.env.NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL?.trim();
  if (!raw) return null;

  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function warnMissingBaseUrlOnce(): void {
  if (warnedMissingChannelImageBase) return;
  warnedMissingChannelImageBase = true;
  console.warn(
    "[VEYRO] NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL is missing or invalid; channel images will fall back to initials/gradient.",
  );
}

/**
 * Shared channel image URL builder (synchronous, zero signing, zero network calls).
 * - When `storageKey` is present: returns `${NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL}/${key}`.
 *   If the base URL env var is missing/invalid, logs a warning once and returns `null`
 *   so callers render initials/gradient.
 * - When `storageKey` is NULL/empty: falls back to the legacy `*_url` column.
 */
export function resolveChannelImageUrl(
  storageKey: string | null | undefined,
  legacyUrl?: string | null | undefined,
): string | null {
  const cleanKey = storageKey?.trim();
  if (cleanKey) {
    const normalizedKey = cleanKey.replace(/^\/+/, "");
    if (!normalizedKey.startsWith("channel-images/") || normalizedKey.includes("..")) {
      return null;
    }

    const baseUrl = getChannelImageBaseUrl();
    if (!baseUrl) {
      warnMissingBaseUrlOnce();
      return null;
    }

    return `${baseUrl}/${normalizedKey}`;
  }

  const cleanLegacy = legacyUrl?.trim();
  return cleanLegacy || null;
}

/** Resolve both avatar and banner URLs for a channel record synchronously. */
export function resolveChannelImages<
  T extends {
    avatar_url?: string | null;
    banner_url?: string | null;
    avatar_storage_key?: string | null;
    banner_storage_key?: string | null;
  },
>(row: T): T & { avatar_url: string | null; banner_url: string | null } {
  return {
    ...row,
    avatar_url: resolveChannelImageUrl(row.avatar_storage_key, row.avatar_url),
    banner_url: resolveChannelImageUrl(row.banner_storage_key, row.banner_url),
  };
}

/** Resolve a channel summary object's avatar_url from avatar_storage_key synchronously. */
export function resolveChannelAvatar<
  T extends {
    avatar_url?: string | null;
    avatar_storage_key?: string | null;
  },
>(row: T): T & { avatar_url: string | null } {
  return {
    ...row,
    avatar_url: resolveChannelImageUrl(row.avatar_storage_key, row.avatar_url),
  };
}
