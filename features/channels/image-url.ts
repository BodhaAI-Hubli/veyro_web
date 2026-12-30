export type DetectedImageMime = "image/jpeg" | "image/png" | "image/webp";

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

function getPublicMediaBaseUrl(): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim();
  if (!baseUrl) return null;

  try {
    return new URL(baseUrl).toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

function hasB2EnvConfig(): boolean {
  return Boolean(
    process.env.B2_ENDPOINT &&
      process.env.B2_REGION &&
      process.env.B2_BUCKET_NAME &&
      process.env.B2_KEY_ID &&
      process.env.B2_APPLICATION_KEY,
  );
}

/**
 * Resolve a channel image URL from its server-owned B2 storage key, falling
 * back to an existing legacy `*_url` (e.g. `@creator` on Supabase Storage)
 * ONLY when no storage key is set yet.
 */
export async function resolveChannelImageUrl(
  storageKey: string | null | undefined,
  legacyUrl: string | null | undefined,
): Promise<string | null> {
  const cleanKey = storageKey?.trim();
  if (cleanKey) {
    const mediaBase = getPublicMediaBaseUrl();
    if (mediaBase) {
      return `${mediaBase}/${cleanKey.replace(/^\/+/, "")}`;
    }

    if (!hasB2EnvConfig()) {
      return legacyUrl?.trim() || null;
    }

    try {
      const { createChannelImagePlaybackUrl } = await import("@/lib/b2");
      return await createChannelImagePlaybackUrl(cleanKey);
    } catch (error) {
      console.warn("[VEYRO] Channel image URL signing failed:", error);
      return legacyUrl?.trim() || null;
    }
  }

  const cleanLegacy = legacyUrl?.trim();
  return cleanLegacy || null;
}

/** Resolve both avatar and banner URLs for a channel record in parallel. */
export async function resolveChannelImages<
  T extends {
    avatar_url?: string | null;
    banner_url?: string | null;
    avatar_storage_key?: string | null;
    banner_storage_key?: string | null;
  },
>(row: T): Promise<T & { avatar_url: string | null; banner_url: string | null }> {
  const [avatarUrl, bannerUrl] = await Promise.all([
    resolveChannelImageUrl(row.avatar_storage_key, row.avatar_url),
    resolveChannelImageUrl(row.banner_storage_key, row.banner_url),
  ]);

  return {
    ...row,
    avatar_url: avatarUrl,
    banner_url: bannerUrl,
  };
}
