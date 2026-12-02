import { cacheLife } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { publicSupabase } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  FeedVideo,
  GetVideoByIdResult,
  PublicVideoRow,
  SearchVideosOptions,
  VideoQueryResult,
  WatchVideoData,
  WatchVideoMetadata,
  WatchVideoRow,
} from "./types";
import {
  canWatchVideo,
  isUuid,
  normalizeSearchQuery,
  toFeedVideo,
} from "./utils";

export const PUBLIC_VIDEO_FEED_SELECT =
  "id, title, status, visibility, description, category, language, tags, thumbnail_url, thumbnail_storage_key, created_at, view_count, channels(channel_name, handle, avatar_url)";

export const WATCH_VIDEO_SELECT = `${PUBLIC_VIDEO_FEED_SELECT}, profile_id, channel_id, storage_key`;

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

/**
 * Fetch cacheable metadata for public or unlisted ready videos (never exposes private videos).
 */
export async function getPublicWatchMetadata(
  videoId: string,
): Promise<WatchVideoMetadata | null> {
  "use cache";
  cacheLife("minutes");

  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return null;
  }

  const { data, error } = await publicSupabase
    .from("videos")
    .select(
      "id, title, description, thumbnail_url, thumbnail_storage_key, visibility",
    )
    .eq("id", normalizedId)
    .eq("status", "ready")
    .in("visibility", ["public", "unlisted"])
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const row = data as Pick<
    WatchVideoRow,
    | "id"
    | "title"
    | "description"
    | "thumbnail_url"
    | "thumbnail_storage_key"
    | "visibility"
  >;

  return {
    id: row.id,
    title: row.title,
    description: row.description ?? null,
    thumbnail_url: await resolvePublicThumbnailUrl(row),
    visibility: row.visibility,
  };
}

/**
 * Load a single watchable video, enforce status/visibility rules, and generate
 * a short-lived signed MP4 playback URL on the server.
 */
export async function getVideoById(
  videoId: string,
): Promise<GetVideoByIdResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found" };
  }

  const { userId } = await auth();

  let viewerProfileId: string | null = null;
  let client = publicSupabase;

  if (userId) {
    try {
      client = await createServerSupabaseClient();
      const { data: profile } = await client
        .from("profiles")
        .select("id")
        .eq("clerk_user_id", userId)
        .maybeSingle();

      viewerProfileId =
        (profile as { id?: string } | null)?.id ?? null;
    } catch (error) {
      console.warn(
        "[VEYRO] Authenticated Supabase lookup fell back to public client:",
        error,
      );
      client = publicSupabase;
      viewerProfileId = null;
    }
  }

  const { data: rawVideo, error: videoError } = await client
    .from("videos")
    .select(WATCH_VIDEO_SELECT)
    .eq("id", normalizedId)
    .maybeSingle();

  if (videoError) {
    console.error("[VEYRO] Watch video lookup failed:", videoError.message);
    return { status: "not_found" };
  }

  const row = rawVideo as WatchVideoRow | null;

  if (!row || !canWatchVideo(row, viewerProfileId)) {
    return { status: "not_found" };
  }

  const [posterUrl, feedResult] = await Promise.all([
    resolvePublicThumbnailUrl(row),
    getPublicVideos(9),
  ]);

  let playbackUrl: string | null = null;

  if (row.storage_key?.trim() && hasB2ServerConfig()) {
    try {
      const { createVideoPlaybackUrl } = await import("@/lib/b2");
      playbackUrl = await createVideoPlaybackUrl(row.storage_key.trim());
    } catch (error) {
      console.error("[VEYRO] Signed playback URL generation failed:", error);
    }
  }

  const normalized = toFeedVideo(row);
  const watchVideo: WatchVideoData = {
    ...normalized,
    thumbnail_url: posterUrl,
    profile_id: row.profile_id,
    channel_id: row.channel_id,
    storage_key: row.storage_key,
    playback_url: playbackUrl,
  };

  const relatedVideos = feedResult.videos
    .filter((item) => item.id !== row.id)
    .slice(0, 8);

  if (!playbackUrl) {
    return {
      status: "playback_error",
      video: watchVideo,
      relatedVideos,
    };
  }

  return {
    status: "ready",
    video: watchVideo,
    relatedVideos,
  };
}
