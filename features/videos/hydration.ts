import { resolveChannelAvatar } from "@/features/channels/image-url";
import { publicSupabase } from "@/lib/supabase/public";
import type { FeedVideo, PublicVideoRow } from "./types";
import { toFeedVideo } from "./utils";

export const PUBLIC_VIDEO_FEED_SELECT =
  "id, channel_id, title, status, visibility, description, category, language, region, tags, thumbnail_url, thumbnail_storage_key, duration_seconds, is_short, created_at, view_count, like_count, channels!channel_id(channel_name, handle, avatar_url, avatar_storage_key)";

function getPublicMediaBaseUrl(): string | null {
  const baseUrl = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.trim();
  if (!baseUrl) return null;

  try {
    return new URL(baseUrl).toString().replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export function hasB2ServerConfig(): boolean {
  return Boolean(
    process.env.B2_ENDPOINT &&
      process.env.B2_REGION &&
      process.env.B2_BUCKET_NAME &&
      process.env.B2_KEY_ID &&
      process.env.B2_APPLICATION_KEY,
  );
}

export async function resolvePublicThumbnailUrl(
  row: Pick<PublicVideoRow, "thumbnail_url" | "thumbnail_storage_key">,
): Promise<string | null> {
  if (row.thumbnail_url) {
    return row.thumbnail_url;
  }

  const storageKey = row.thumbnail_storage_key?.trim();
  if (!storageKey) {
    return null;
  }

  const mediaBase = getPublicMediaBaseUrl();
  if (mediaBase) {
    return `${mediaBase}/${storageKey.replace(/^\/+/, "")}`;
  }

  if (!hasB2ServerConfig()) {
    return null;
  }

  try {
    const { createThumbnailPlaybackUrl } = await import("@/lib/b2");
    return await createThumbnailPlaybackUrl(storageKey);
  } catch (error) {
    console.warn("[VEYRO] Thumbnail URL signing failed:", error);
    return null;
  }
}

export async function hydrateFeedRows(
  rows: PublicVideoRow[],
): Promise<FeedVideo[]> {
  return Promise.all(
    rows.map(async (row) => {
      const normalized = toFeedVideo(row);
      const resolvedThumbnailUrl = await resolvePublicThumbnailUrl(row);
      return {
        ...normalized,
        thumbnail_url: resolvedThumbnailUrl,
        channels: Array.isArray(normalized.channels)
          ? normalized.channels.map((ch) => resolveChannelAvatar(ch))
          : normalized.channels
            ? resolveChannelAvatar(normalized.channels)
            : null,
      };
    }),
  );
}

export function checkSupabaseConfigPresent(): boolean {
  return Boolean(publicSupabase);
}
