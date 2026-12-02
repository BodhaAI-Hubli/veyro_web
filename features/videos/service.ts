import { cacheLife } from "next/cache";
import { publicSupabase } from "@/lib/supabase/public";
import type {
  FeedVideo,
  PublicVideoRow,
  SearchVideosOptions,
  VideoQueryResult,
} from "./types";
import { normalizeSearchQuery, toFeedVideo } from "./utils";

export const PUBLIC_VIDEO_FEED_SELECT =
  "id, title, status, visibility, description, category, language, tags, thumbnail_url, thumbnail_storage_key, created_at, view_count, channels(channel_name, handle, avatar_url)";

function escapeIlikeTerm(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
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

function hasB2ServerConfig(): boolean {
  return Boolean(
    process.env.B2_ENDPOINT &&
      process.env.B2_REGION &&
      process.env.B2_BUCKET_NAME &&
      process.env.B2_KEY_ID &&
      process.env.B2_APPLICATION_KEY,
  );
}

async function resolvePublicThumbnailUrl(
  row: PublicVideoRow,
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

async function hydrateFeedRows(rows: PublicVideoRow[]): Promise<FeedVideo[]> {
  return Promise.all(
    rows.map(async (row) => {
      const normalized = toFeedVideo(row);
      const resolvedThumbnailUrl = await resolvePublicThumbnailUrl(row);
      return {
        ...normalized,
        thumbnail_url: resolvedThumbnailUrl,
      };
    }),
  );
}

async function fetchPublicFeed(
  limit: number,
  searchTerm?: string,
): Promise<VideoQueryResult> {
  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

  let request = publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("status", "ready")
    .eq("visibility", "public");

  if (searchTerm) {
    request = request.ilike("title", `%${escapeIlikeTerm(searchTerm)}%`);
  }

  const { data, error } = await request
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) {
    console.error(
      searchTerm ? "VEYRO video search failed:" : "VEYRO feed query failed:",
      error.message,
    );
    return { videos: [], loadError: true };
  }

  const rows = (data ?? []) as PublicVideoRow[];

  return {
    videos: await hydrateFeedRows(rows),
    loadError: false,
  };
}

/**
 * Fetch the public home video feed via the anonymous Supabase client.
 */
export async function getPublicVideos(limit = 12): Promise<VideoQueryResult> {
  "use cache";
  cacheLife("minutes");

  return fetchPublicFeed(limit);
}

/**
 * Search public ready videos by title. Falls back to the default public feed
 * when the search query is empty.
 */
export async function searchVideos(
  rawQuery: string,
  options: SearchVideosOptions = {},
): Promise<VideoQueryResult> {
  "use cache";
  cacheLife("minutes");

  const query = normalizeSearchQuery(rawQuery);
  const limit = options.limit ?? 20;

  if (!query) {
    return fetchPublicFeed(limit);
  }

  return fetchPublicFeed(limit, query);
}
