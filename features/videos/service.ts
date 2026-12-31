import { cacheLife, cacheTag, revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import {
  getCreatorCategoryBySlug,
  getLocalAreaBySlug,
} from "@/config/hubli-dharwad";
import { KARNATAKA_DISTRICT_SLUGS, getRegionBySlug } from "@/config/regions";
import { resolveChannelImages } from "@/features/channels/image-url";
import { notifySubscribersOnPublish } from "@/features/notifications/service";
import type { Channel } from "@/features/channels/types";
import { publicSupabase } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  PUBLIC_VIDEO_FEED_SELECT,
  hasB2ServerConfig,
  hydrateFeedRows,
  resolvePublicThumbnailUrl,
} from "./hydration";
import { getCreatorDislikeCountsMap } from "./engagement";
import type {
  CreatorVideoItem,
  CreatorVideoRow,
  CreatorVideosResult,
  CreatorVideosStatusCounts,
  DeleteVideoResult,
  FeedVideo,
  GetCreatorVideoByIdResult,
  GetLocalFeedResult,
  GetVideoByIdResult,
  LatestVideosPageResult,
  LocalFeedTier,
  LocalFeedVideo,
  PublicVideoRow,
  SearchVideosOptions,
  TrendingRegionVideosResult,
  UpdateVideoDetailsResult,
  VideoQueryResult,
  VideoReactionValue,
  WatchVideoData,
  WatchVideoMetadata,
  WatchVideoRow,
} from "./types";

export {
  PUBLIC_VIDEO_FEED_SELECT,
  hasB2ServerConfig,
  hydrateFeedRows,
  resolvePublicThumbnailUrl,
};
import {
  CREATOR_STORAGE_CAP_BYTES,
  canWatchVideo,
  isUuid,
  normalizeSearchQuery,
  orderUpNextVideos,
  resolveTrendingInDistrictResult,
  toFeedVideo,
  validateVideoMetadataInput,
} from "./utils";

export const WATCH_VIDEO_SELECT =
  "id, title, status, visibility, description, category, language, region, tags, thumbnail_url, thumbnail_storage_key, duration_seconds, is_short, width, height, created_at, view_count, like_count, comment_count, comments_enabled, profile_id, channel_id, storage_key, channels!channel_id(channel_name, handle, avatar_url, avatar_storage_key, subscriber_count)";

function escapeIlikeTerm(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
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
  } else {
    request = request.eq("is_short", false);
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
  cacheTag("public-videos");

  return fetchPublicFeed(limit);
}

/**
 * Fetch compact Shorts shelf items for the home page (ready + public + is_short = true).
 */
export async function getPublicShortsShelf(
  limit = 8,
): Promise<VideoQueryResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public-videos");

  const safeLimit = Math.max(1, Math.min(12, Math.floor(limit)));
  const { data, error } = await publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("status", "ready")
    .eq("visibility", "public")
    .eq("is_short", true)
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) {
    console.error("VEYRO Shorts shelf query failed:", error.message);
    return { videos: [], loadError: true };
  }

  return {
    videos: await hydrateFeedRows((data ?? []) as PublicVideoRow[]),
    loadError: false,
  };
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
  cacheTag("public-videos");

  const query = normalizeSearchQuery(rawQuery);
  const limit = options.limit ?? 20;

  if (!query) {
    return fetchPublicFeed(limit);
  }

  return fetchPublicFeed(limit, query);
}

const MAX_LOCAL_PAGE_SIZE = 20;

interface TaggedLocalRow {
  row: PublicVideoRow;
  localTier: LocalFeedTier;
}

async function queryLocalTierRows(
  regions: readonly string[],
  limit: number,
  excludeShorts = false,
): Promise<{ rows: PublicVideoRow[]; error: boolean }> {
  if (regions.length === 0) {
    return { rows: [], error: false };
  }

  let query = publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("status", "ready")
    .eq("visibility", "public");

  if (excludeShorts) {
    query = query.eq("is_short", false);
  }

  query =
    regions.length === 1
      ? query.eq("region", regions[0])
      : query.in("region", [...regions]);

  const { data, error } = await query
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("[VEYRO] Local feed tier query failed:", error.message);
    return { rows: [], error: true };
  }

  return { rows: (data ?? []) as PublicVideoRow[], error: false };
}

async function getCachedLocalFeed(
  regionSlug: string,
  page: number,
  pageSize: number,
  excludeShorts: boolean,
): Promise<GetLocalFeedResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public-videos", `local-${regionSlug}`);

  const district = getRegionBySlug(regionSlug);
  if (!district) {
    return {
      region: null,
      videos: [],
      hasMore: false,
      loadError: false,
      tierCounts: { district: 0, neighbor: 0, karnataka: 0 },
    };
  }

  const neighborSlugs = district.neighbors;
  const excludeSet = new Set<string>([district.slug, ...neighborSlugs]);
  const otherDistrictSlugs = KARNATAKA_DISTRICT_SLUGS.filter(
    (slug) => !excludeSet.has(slug),
  );

  const fetchWindow = Math.min(200, page * pageSize + 1);

  const [tier1, tier2, tier3] = await Promise.all([
    queryLocalTierRows([district.slug], fetchWindow, excludeShorts),
    queryLocalTierRows(neighborSlugs, fetchWindow, excludeShorts),
    queryLocalTierRows(otherDistrictSlugs, fetchWindow, excludeShorts),
  ]);

  if (tier1.error && tier2.error && tier3.error) {
    return {
      region: district.slug,
      videos: [],
      hasMore: false,
      loadError: true,
      tierCounts: { district: 0, neighbor: 0, karnataka: 0 },
    };
  }

  const seenIds = new Set<string>();
  const combined: TaggedLocalRow[] = [];
  const tierCounts = { district: 0, neighbor: 0, karnataka: 0 };

  const appendTier = (rows: PublicVideoRow[], tier: LocalFeedTier) => {
    for (const row of rows) {
      if (seenIds.has(row.id)) continue;
      seenIds.add(row.id);
      combined.push({ row, localTier: tier });
      tierCounts[tier] += 1;
    }
  };

  appendTier(tier1.rows, "district");
  appendTier(tier2.rows, "neighbor");
  appendTier(tier3.rows, "karnataka");

  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  const sliced = combined.slice(start, end);
  const hasMore = combined.length > end;

  const hydrated = await hydrateFeedRows(sliced.map((entry) => entry.row));
  const videos: LocalFeedVideo[] = hydrated.map((video, index) => ({
    ...video,
    localTier: sliced[index]?.localTier ?? "karnataka",
  }));

  return {
    region: district.slug,
    videos,
    hasMore,
    loadError: tier1.error || tier2.error || tier3.error,
    tierCounts,
  };
}

/**
 * Fetch the hyper-local Karnataka video feed ordered by:
 * 1) selected district, 2) neighboring districts, 3) rest of Karnataka.
 * Cookie reading happens strictly outside this cached function inside Suspense.
 */
export async function getLocalFeed(
  rawRegionSlug: string | null | undefined,
  options?: { page?: number; pageSize?: number; excludeShorts?: boolean },
): Promise<GetLocalFeedResult> {
  const district = getRegionBySlug(rawRegionSlug);
  if (!district) {
    return {
      region: null,
      videos: [],
      hasMore: false,
      loadError: false,
      tierCounts: { district: 0, neighbor: 0, karnataka: 0 },
    };
  }

  const pageSize = Math.max(
    1,
    Math.min(MAX_LOCAL_PAGE_SIZE, Math.floor(options?.pageSize ?? 12)),
  );
  const page = Math.max(1, Math.floor(options?.page ?? 1));

  return getCachedLocalFeed(
    district.slug,
    page,
    pageSize,
    Boolean(options?.excludeShorts),
  );
}

/**
 * Fetch the compact "Near you" home shelf for a viewer's chosen district.
 * Excludes Shorts so the 16:9 shelf shows regular landscape videos.
 */
export async function getNearYouVideos(
  rawRegionSlug: string | null | undefined,
  limit = 3,
): Promise<GetLocalFeedResult> {
  const safeLimit = Math.max(1, Math.min(MAX_LOCAL_PAGE_SIZE, Math.floor(limit)));
  return getLocalFeed(rawRegionSlug, {
    page: 1,
    pageSize: safeLimit,
    excludeShorts: true,
  });
}

/**
 * Fetch paginated public non-Short videos sorted newest-first for the Home "Latest" grid.
 */
export async function getLatestPublicVideos(options?: {
  page?: number;
  pageSize?: number;
}): Promise<LatestVideosPageResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public-videos");

  const pageSize = Math.max(1, Math.min(20, Math.floor(options?.pageSize ?? 20)));
  const page = Math.max(1, Math.floor(options?.page ?? 1));
  const from = (page - 1) * pageSize;
  const to = from + pageSize; // fetch +1 row to detect hasMore

  const { data, error } = await publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("status", "ready")
    .eq("visibility", "public")
    .eq("is_short", false)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    console.error("[VEYRO] Latest feed query failed:", error.message);
    return {
      videos: [],
      page,
      pageSize,
      hasMore: false,
      loadError: true,
    };
  }

  const rows = (data ?? []) as PublicVideoRow[];
  const hasMore = rows.length > pageSize;
  const hydrated = await hydrateFeedRows(rows.slice(0, pageSize));

  return {
    videos: hydrated,
    page,
    pageSize,
    hasMore,
    loadError: false,
  };
}

/**
 * Compute a UTC-midnight-aligned ISO cutoff 30 days ago inside `"use cache"`
 * so Cache Components and Partial Prefetching never read uncached `Date.now()`
 * during prerendering, while keeping trending queries on a stable key.
 */
export async function getThirtyDaysCutoffIso(): Promise<string> {
  "use cache";
  cacheLife("hours");

  const dayMs = 24 * 60 * 60 * 1000;
  const todayUtcMidnightMs = Math.floor(Date.now() / dayMs) * dayMs;
  return new Date(todayUtcMidnightMs - 30 * dayMs).toISOString();
}

/**
 * Generate a fresh short-lived signed MP4 playback URL for an already-authorized
 * watchable video (used to recover once when a signed playback URL expires).
 */
export async function getWatchPlaybackUrl(
  videoId: string,
): Promise<
  | { status: "ok"; playbackUrl: string }
  | { status: "not_found" }
  | { status: "error" }
> {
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
      viewerProfileId = (profile as { id?: string } | null)?.id ?? null;
    } catch {
      client = publicSupabase;
      viewerProfileId = null;
    }
  }

  const { data: rawVideo, error } = await client
    .from("videos")
    .select("id, profile_id, status, visibility, storage_key")
    .eq("id", normalizedId)
    .maybeSingle();

  if (error || !rawVideo) {
    return { status: "not_found" };
  }

  const row = rawVideo as {
    id: string;
    profile_id: string;
    status: string;
    visibility: string;
    storage_key: string | null;
  };

  if (!canWatchVideo(row, viewerProfileId)) {
    return { status: "not_found" };
  }

  const storageKey = row.storage_key?.trim();
  if (!storageKey || !hasB2ServerConfig()) {
    return { status: "error" };
  }

  try {
    const { createVideoPlaybackUrl } = await import("@/lib/b2");
    const playbackUrl = await createVideoPlaybackUrl(storageKey);
    return { status: "ok", playbackUrl };
  } catch (err) {
    console.error("[VEYRO] Watch playback refresh failed:", err);
    return { status: "error" };
  }
}

/**
 * Fetch the most-viewed public non-Short videos from the last 30 days in a district,
 * falling back honestly to all-time top-viewed videos from that same district when empty.
 */
export async function getTrendingInRegionVideos(
  rawRegionSlug: string | null | undefined,
  sinceIso?: string,
  limit = 12,
): Promise<TrendingRegionVideosResult> {
  "use cache";
  cacheLife("minutes");

  const district = getRegionBySlug(rawRegionSlug);
  if (!district) {
    return { videos: [], usedFallback: false, loadError: false };
  }

  cacheTag("public-videos", `local-${district.slug}`);
  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  const dayMs = 24 * 60 * 60 * 1000;
  const resolvedSinceIso =
    sinceIso ??
    new Date(
      Math.floor(Date.now() / dayMs) * dayMs - 30 * dayMs,
    ).toISOString();

  const { data: recentData, error: recentError } = await publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("status", "ready")
    .eq("visibility", "public")
    .eq("is_short", false)
    .eq("region", district.slug)
    .gte("created_at", resolvedSinceIso)
    .order("view_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (recentError) {
    console.error("[VEYRO] Trending district query failed:", recentError.message);
    return { videos: [], usedFallback: false, loadError: true };
  }

  const recentRows = (recentData ?? []) as PublicVideoRow[];
  if (recentRows.length > 0) {
    return {
      videos: await hydrateFeedRows(recentRows),
      usedFallback: false,
      loadError: false,
    };
  }

  const { data: fallbackData, error: fallbackError } = await publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("status", "ready")
    .eq("visibility", "public")
    .eq("is_short", false)
    .eq("region", district.slug)
    .order("view_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (fallbackError) {
    console.error(
      "[VEYRO] Trending district fallback query failed:",
      fallbackError.message,
    );
    return { videos: [], usedFallback: false, loadError: true };
  }

  const fallbackVideos = await hydrateFeedRows(
    (fallbackData ?? []) as PublicVideoRow[],
  );

  return {
    ...resolveTrendingInDistrictResult({
      recentTrending: [],
      allTimeDistrictFallback: fallbackVideos,
      regionSlug: district.slug,
      limit: safeLimit,
    }),
    loadError: false,
  };
}

/**
 * Fetch recent ready public non-Short videos from channels the viewer subscribes to.
 */
export async function getSubscribedChannelRecentVideos(
  channelIds: readonly string[],
  limit = 20,
): Promise<FeedVideo[]> {
  const validIds = channelIds
    .map((id) => id.trim())
    .filter((id) => isUuid(id))
    .slice(0, 50);

  if (validIds.length === 0) {
    return [];
  }

  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("videos")
      .select(PUBLIC_VIDEO_FEED_SELECT)
      .in("channel_id", validIds)
      .eq("status", "ready")
      .eq("visibility", "public")
      .eq("is_short", false)
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (error) {
      console.warn(
        "[VEYRO] Subscribed channels Home feed query failed:",
        error.message,
      );
      return [];
    }

    return hydrateFeedRows((data ?? []) as PublicVideoRow[]);
  } catch (error) {
    console.warn(
      "[VEYRO] Subscribed channels Home feed lookup failed:",
      error,
    );
    return [];
  }
}

/**
 * Fetch public non-Short candidates matching a viewer's district or language
 * for Home "For You" v1 ordering.
 */
export async function getRegionAndLanguageCandidateVideos(
  rawRegionSlug: string | null | undefined,
  rawLanguageLabel: string | null | undefined,
  limit = 20,
): Promise<FeedVideo[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("public-videos");

  const district = getRegionBySlug(rawRegionSlug);
  const languageLabel = rawLanguageLabel?.trim() || null;

  if (!district && !languageLabel) {
    return [];
  }

  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  const queries: Promise<{ data: unknown[] | null; error: { message: string } | null }>[] =
    [];

  if (district) {
    queries.push(
      Promise.resolve(
        publicSupabase
          .from("videos")
          .select(PUBLIC_VIDEO_FEED_SELECT)
          .eq("status", "ready")
          .eq("visibility", "public")
          .eq("is_short", false)
          .eq("region", district.slug)
          .order("created_at", { ascending: false })
          .limit(safeLimit),
      ),
    );
  }

  if (languageLabel) {
    queries.push(
      Promise.resolve(
        publicSupabase
          .from("videos")
          .select(PUBLIC_VIDEO_FEED_SELECT)
          .eq("status", "ready")
          .eq("visibility", "public")
          .eq("is_short", false)
          .ilike("language", escapeIlikeTerm(languageLabel))
          .order("created_at", { ascending: false })
          .limit(safeLimit),
      ),
    );
  }

  const settled = await Promise.all(queries);
  const rows: PublicVideoRow[] = [];
  const seen = new Set<string>();

  for (const res of settled) {
    if (res.error || !res.data) continue;
    for (const raw of res.data as PublicVideoRow[]) {
      if (!raw?.id || seen.has(raw.id)) continue;
      seen.add(raw.id);
      rows.push(raw);
    }
  }

  return hydrateFeedRows(rows.slice(0, safeLimit));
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
  cacheTag("public-videos", `video-${normalizedId}`);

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

  const [
    posterUrl,
    feedResult,
    subscribedByViewer,
    viewerReaction,
    savedByViewer,
    watchHistoryState,
  ] = await Promise.all([
    resolvePublicThumbnailUrl(row),
    getPublicVideos(20),
    viewerProfileId &&
    client !== publicSupabase &&
    viewerProfileId !== row.profile_id
      ? checkViewerSubscribedToChannel(
          client as Awaited<ReturnType<typeof createServerSupabaseClient>>,
          viewerProfileId,
          row.channel_id,
        )
      : Promise.resolve(false),
    viewerProfileId && client !== publicSupabase
      ? checkViewerVideoReaction(
          client as Awaited<ReturnType<typeof createServerSupabaseClient>>,
          normalizedId,
          viewerProfileId,
        )
      : Promise.resolve(0 as VideoReactionValue),
    viewerProfileId && client !== publicSupabase
      ? checkViewerSavedVideo(
          client as Awaited<ReturnType<typeof createServerSupabaseClient>>,
          normalizedId,
          viewerProfileId,
        )
      : Promise.resolve(false),
    viewerProfileId && client !== publicSupabase
      ? checkViewerWatchHistoryState(
          client as Awaited<ReturnType<typeof createServerSupabaseClient>>,
          normalizedId,
          viewerProfileId,
        )
      : Promise.resolve({ resumeSeconds: null, paused: false }),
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
  const channelSummary = Array.isArray(row.channels)
    ? row.channels[0]
    : row.channels;
  const channelSubscriberCount =
    typeof channelSummary?.subscriber_count === "number" &&
    Number.isFinite(channelSummary.subscriber_count)
      ? Math.max(0, channelSummary.subscriber_count)
      : 0;

  const watchVideo: WatchVideoData = {
    ...normalized,
    thumbnail_url: posterUrl,
    profile_id: row.profile_id,
    channel_id: row.channel_id,
    storage_key: row.storage_key,
    playback_url: playbackUrl,
    commentCount:
      typeof row.comment_count === "number" && Number.isFinite(row.comment_count)
        ? Math.max(0, Math.floor(row.comment_count))
        : 0,
    commentsEnabled: row.comments_enabled !== false,
    likedByViewer: viewerReaction === 1,
    viewerReaction,
    savedByViewer,
    initialResumeSeconds: watchHistoryState.resumeSeconds,
    watchHistoryPaused: watchHistoryState.paused,
    channelSubscriberCount,
    subscribedByViewer,
    isOwnChannel: Boolean(
      viewerProfileId && row.profile_id && viewerProfileId === row.profile_id,
    ),
  };

  const relatedVideos = orderUpNextVideos(feedResult.videos, watchVideo, 20);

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

async function checkViewerSubscribedToChannel(
  client: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  profileId: string,
  channelId: string,
): Promise<boolean> {
  try {
    const { data, error } = await client
      .from("subscriptions")
      .select("id")
      .eq("profile_id", profileId)
      .eq("channel_id", channelId)
      .maybeSingle();

    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

async function checkViewerVideoReaction(
  client: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  videoId: string,
  profileId: string,
): Promise<VideoReactionValue> {
  try {
    const { data, error } = await client
      .from("likes")
      .select("value")
      .eq("video_id", videoId)
      .eq("profile_id", profileId)
      .maybeSingle();

    if (error || !data) return 0;
    const rawValue = (data as { value?: unknown }).value;
    if (rawValue === 1) return 1;
    if (rawValue === -1) return -1;
    return 0;
  } catch {
    return 0;
  }
}

async function checkViewerSavedVideo(
  client: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  videoId: string,
  profileId: string,
): Promise<boolean> {
  try {
    const { data, error } = await client
      .from("saved_videos")
      .select("id")
      .eq("video_id", videoId)
      .eq("profile_id", profileId)
      .maybeSingle();

    if (error) return false;
    return Boolean(data);
  } catch {
    return false;
  }
}

async function checkViewerWatchHistoryState(
  client: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  videoId: string,
  profileId: string,
): Promise<{ resumeSeconds: number | null; paused: boolean }> {
  try {
    const [{ data: historyRow }, { data: profileRow }] = await Promise.all([
      client
        .from("watch_history")
        .select("progress_seconds")
        .eq("video_id", videoId)
        .eq("profile_id", profileId)
        .maybeSingle(),
      client
        .from("profiles")
        .select("watch_history_paused")
        .eq("id", profileId)
        .maybeSingle(),
    ]);

    const rawProgress = (historyRow as { progress_seconds?: unknown } | null)
      ?.progress_seconds;
    const resumeSeconds =
      typeof rawProgress === "number" &&
      Number.isFinite(rawProgress) &&
      rawProgress >= 5
        ? Math.floor(rawProgress)
        : null;

    const paused = Boolean(
      (profileRow as { watch_history_paused?: boolean | null } | null)
        ?.watch_history_paused,
    );

    return { resumeSeconds, paused };
  } catch {
    return { resumeSeconds: null, paused: false };
  }
}

const CREATOR_VIDEO_SELECT =
  "id, profile_id, channel_id, title, description, category, language, region, tags, audience, visibility, comments_enabled, status, processing_error, thumbnail_url, thumbnail_storage_key, file_size_bytes, view_count, like_count, comment_count, created_at, updated_at, channels!channel_id(channel_name, handle, avatar_url, avatar_storage_key)";

const EMPTY_STATUS_COUNTS: CreatorVideosStatusCounts = {
  total: 0,
  draft: 0,
  uploaded: 0,
  processing: 0,
  ready: 0,
  failed: 0,
};

export function revalidateVideoCaches(options: {
  videoId?: string | null;
  channelId?: string | null;
  channelHandle?: string | null;
  region?: string | null;
  previousRegion?: string | null;
}): void {
  revalidateTag("public-videos", { expire: 0 });
  if (options.region) {
    revalidateTag(`local-${options.region}`, { expire: 0 });
  }
  if (options.previousRegion && options.previousRegion !== options.region) {
    revalidateTag(`local-${options.previousRegion}`, { expire: 0 });
  }
  if (options.videoId) {
    revalidateTag(`video-${options.videoId}`, { expire: 0 });
    revalidatePath(`/watch/${options.videoId}`);
    revalidatePath(`/studio/videos/${options.videoId}/edit`);
  }
  if (options.channelId) {
    revalidateTag(`channel-videos-${options.channelId}`, { expire: 0 });
  }
  if (options.channelHandle) {
    revalidateTag(`channel-${options.channelHandle}`, { expire: 0 });
    revalidatePath(`/channel/${options.channelHandle}`);
  }
  revalidatePath("/");
  revalidatePath("/local");
  revalidatePath("/search");
  revalidatePath("/studio");
  revalidatePath("/studio/videos");
}

function extractChannelFields(
  channels:
    | { channel_name?: string | null; handle?: string | null }
    | Array<{ channel_name?: string | null; handle?: string | null }>
    | null
    | undefined,
): { channel_name: string | null; handle: string | null } {
  const first = Array.isArray(channels) ? channels[0] : channels;
  return {
    channel_name: first?.channel_name ?? null,
    handle: first?.handle ?? null,
  };
}

async function hydrateCreatorVideo(row: CreatorVideoRow): Promise<CreatorVideoItem> {
  const channel = extractChannelFields(row.channels);
  return {
    id: row.id,
    profile_id: row.profile_id,
    channel_id: row.channel_id,
    title: row.title,
    description: typeof row.description === "string" ? row.description : "",
    category: row.category ?? null,
    language: row.language ?? null,
    region: row.region ?? null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    audience: row.audience,
    visibility: row.visibility,
    comments_enabled: row.comments_enabled !== false,
    status: row.status,
    processing_error: row.processing_error ?? null,
    thumbnail_url: await resolvePublicThumbnailUrl(row),
    file_size_bytes:
      typeof row.file_size_bytes === "number" && Number.isFinite(row.file_size_bytes)
        ? Math.max(0, row.file_size_bytes)
        : 0,
    view_count:
      typeof row.view_count === "number" && Number.isFinite(row.view_count)
        ? Math.max(0, row.view_count)
        : 0,
    like_count:
      typeof row.like_count === "number" && Number.isFinite(row.like_count)
        ? Math.max(0, row.like_count)
        : 0,
    comment_count:
      typeof row.comment_count === "number" && Number.isFinite(row.comment_count)
        ? Math.max(0, row.comment_count)
        : 0,
    created_at: row.created_at,
    updated_at: row.updated_at ?? null,
    channel_name: channel.channel_name,
    channel_handle: channel.handle,
  };
}

type CreatorContextResult =
  | {
      status: "ok";
      supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
      profileId: string;
      channel: Channel | null;
    }
  | { status: "unauthenticated" | "no_channel" | "error" };

async function getAuthenticatedCreatorContext(): Promise<CreatorContextResult> {
  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated" };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[VEYRO] Creator profile lookup failed:", profileError.message);
      return { status: "error" };
    }

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return { status: "no_channel" };
    }

    const { data: channel, error: channelError } = await supabase
      .from("channels")
      .select(
        "id, profile_id, channel_name, handle, description, avatar_url, banner_url, avatar_storage_key, banner_storage_key, subscriber_count, region",
      )
      .eq("profile_id", profileId)
      .maybeSingle();

    const resolvedChannelRow =
      channelError?.code === "42703"
        ? (
            await supabase
              .from("channels")
              .select(
                "id, profile_id, channel_name, handle, description, avatar_url, banner_url, subscriber_count, region",
              )
              .eq("profile_id", profileId)
              .maybeSingle()
          ).data
        : channel;

    if (channelError && channelError.code !== "42703") {
      console.error("[VEYRO] Creator channel lookup failed:", channelError.message);
      return { status: "error" };
    }

    if (!resolvedChannelRow) {
      return { status: "no_channel" };
    }

    return {
      status: "ok",
      supabase,
      profileId,
      channel: resolveChannelImages(resolvedChannelRow as Channel),
    };
  } catch (error) {
    console.error("[VEYRO] Creator context lookup failed:", error);
    return { status: "error" };
  }
}

export async function getCreatorVideos(options?: {
  page?: number;
  pageSize?: number;
}): Promise<CreatorVideosResult> {
  const pageSize = Math.max(1, Math.min(50, Math.floor(options?.pageSize ?? 12)));
  const requestedPage = Math.max(1, Math.floor(options?.page ?? 1));

  const context = await getAuthenticatedCreatorContext();
  if (context.status !== "ok") {
    return {
      status: context.status,
      channel: null,
      videos: [],
      totalCount: 0,
      page: 1,
      pageSize,
      totalPages: 1,
      usedBytes: 0,
      quotaBytes: CREATOR_STORAGE_CAP_BYTES,
      statusCounts: { ...EMPTY_STATUS_COUNTS },
    };
  }

  const { supabase, profileId, channel } = context;

  const { data: summaryRows, error: summaryError } = await supabase
    .from("videos")
    .select("id, status, file_size_bytes")
    .eq("profile_id", profileId);

  if (summaryError) {
    console.error("[VEYRO] Studio video stats lookup failed:", summaryError.message);
    return {
      status: "error",
      channel,
      videos: [],
      totalCount: 0,
      page: 1,
      pageSize,
      totalPages: 1,
      usedBytes: 0,
      quotaBytes: CREATOR_STORAGE_CAP_BYTES,
      statusCounts: { ...EMPTY_STATUS_COUNTS },
    };
  }

  const stats = (summaryRows ?? []) as Array<{
    id: string;
    status: string;
    file_size_bytes: number | null;
  }>;

  const statusCounts: CreatorVideosStatusCounts = { ...EMPTY_STATUS_COUNTS };
  let usedBytes = 0;

  for (const row of stats) {
    statusCounts.total += 1;
    if (row.status === "draft") statusCounts.draft += 1;
    else if (row.status === "uploaded") statusCounts.uploaded += 1;
    else if (row.status === "processing") statusCounts.processing += 1;
    else if (row.status === "ready") statusCounts.ready += 1;
    else if (row.status === "failed") statusCounts.failed += 1;

    if (row.status !== "failed" && typeof row.file_size_bytes === "number" && row.file_size_bytes > 0) {
      usedBytes += row.file_size_bytes;
    }
  }

  const totalCount = statusCounts.total;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const from = (currentPage - 1) * pageSize;
  const to = from + pageSize - 1;

  if (totalCount === 0) {
    return {
      status: "ok",
      channel,
      videos: [],
      totalCount: 0,
      page: 1,
      pageSize,
      totalPages: 1,
      usedBytes: 0,
      quotaBytes: CREATOR_STORAGE_CAP_BYTES,
      statusCounts,
    };
  }

  const { data: pageRows, error: pageError } = await supabase
    .from("videos")
    .select(CREATOR_VIDEO_SELECT)
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (pageError) {
    console.error("[VEYRO] Studio video list lookup failed:", pageError.message);
    return {
      status: "error",
      channel,
      videos: [],
      totalCount,
      page: currentPage,
      pageSize,
      totalPages,
      usedBytes,
      quotaBytes: CREATOR_STORAGE_CAP_BYTES,
      statusCounts,
    };
  }

  const typedRows = (pageRows ?? []) as CreatorVideoRow[];
  const dislikeCounts = await getCreatorDislikeCountsMap(
    supabase,
    typedRows.map((row) => row.id),
  );

  const videos = await Promise.all(
    typedRows.map(async (row) => {
      const hydrated = await hydrateCreatorVideo(row);
      return {
        ...hydrated,
        dislike_count: dislikeCounts.get(row.id) ?? 0,
      };
    }),
  );

  return {
    status: "ok",
    channel,
    videos,
    totalCount,
    page: currentPage,
    pageSize,
    totalPages,
    usedBytes,
    quotaBytes: CREATOR_STORAGE_CAP_BYTES,
    statusCounts,
  };
}

export async function getCreatorVideoById(
  videoId: string,
): Promise<GetCreatorVideoByIdResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found" };
  }

  const context = await getAuthenticatedCreatorContext();
  if (context.status === "unauthenticated") {
    return { status: "unauthenticated" };
  }
  if (context.status === "no_channel") {
    return { status: "not_found" };
  }
  if (context.status !== "ok") {
    return { status: "error" };
  }

  const { data, error } = await context.supabase
    .from("videos")
    .select(CREATOR_VIDEO_SELECT)
    .eq("id", normalizedId)
    .eq("profile_id", context.profileId)
    .maybeSingle();

  if (error) {
    console.error("[VEYRO] Studio video lookup failed:", error.message);
    return { status: "error" };
  }

  if (!data) {
    return { status: "not_found" };
  }

  const hydrated = await hydrateCreatorVideo(data as CreatorVideoRow);
  const [dislikeCounts, areaLookup] = await Promise.all([
    getCreatorDislikeCountsMap(context.supabase, [normalizedId]),
    context.supabase
      .from("videos")
      .select("area")
      .eq("id", normalizedId)
      .eq("profile_id", context.profileId)
      .maybeSingle(),
  ]);
  const videoArea =
    !areaLookup.error && areaLookup.data
      ? ((areaLookup.data as { area?: string | null }).area ?? null)
      : null;

  return {
    status: "ok",
    video: {
      ...hydrated,
      area: videoArea,
      dislike_count: dislikeCounts.get(normalizedId) ?? 0,
    },
  };
}

export async function updateVideoDetails(
  videoId: string,
  rawInput: unknown,
): Promise<UpdateVideoDetailsResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Video not found." };
  }

  const validation = validateVideoMetadataInput(rawInput);
  if (!validation.ok) {
    return { status: "validation_error", message: validation.message };
  }

  const context = await getAuthenticatedCreatorContext();
  if (context.status === "unauthenticated") {
    return { status: "unauthenticated", message: "Unauthorized" };
  }
  if (context.status === "no_channel") {
    return { status: "not_found", message: "Channel not found." };
  }
  if (context.status !== "ok") {
    return { status: "error", message: "Could not verify creator account." };
  }

  const { supabase, profileId, channel } = context;

  const updatePayload: Record<string, unknown> = {
    title: validation.data.title,
    description: validation.data.description || "",
    category: validation.data.category,
    language: validation.data.language,
    region: validation.data.region,
    tags: Array.isArray(validation.data.tags) ? validation.data.tags : [],
    audience: validation.data.audience,
    visibility: validation.data.visibility,
    comments_enabled: validation.data.comments_enabled,
  };
  if (validation.data.area !== undefined) {
    updatePayload.area = validation.data.area;
  }

  const { data: updatedRow, error: updateError } = await supabase
    .from("videos")
    .update(updatePayload)
    .eq("id", normalizedId)
    .eq("profile_id", profileId)
    .select(CREATOR_VIDEO_SELECT)
    .maybeSingle();

  if (updateError) {
    if (updateError.code === "42703" && validation.data.area !== undefined) {
      return {
        status: "error",
        message:
          "Apply the latest Hubli-Dharwad database migration before saving video area.",
      };
    }
    console.error("[VEYRO] Studio video update failed:", updateError.message);
    return { status: "error", message: "Could not save video details." };
  }

  if (!updatedRow) {
    return { status: "not_found", message: "Video not found." };
  }

  const hydrated = await hydrateCreatorVideo(updatedRow as CreatorVideoRow);

  // Best-effort, idempotent subscriber notification when a ready video is public.
  if (hydrated.status === "ready" && hydrated.visibility === "public") {
    await notifySubscribersOnPublish(normalizedId, supabase);
  }

  revalidateVideoCaches({
    videoId: normalizedId,
    channelId: hydrated.channel_id,
    channelHandle: hydrated.channel_handle ?? channel?.handle ?? null,
    region: hydrated.region,
  });

  return { status: "ok", video: hydrated };
}

export async function deleteVideo(videoId: string): Promise<DeleteVideoResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Video not found." };
  }

  const context = await getAuthenticatedCreatorContext();
  if (context.status === "unauthenticated") {
    return { status: "unauthenticated", message: "Unauthorized" };
  }
  if (context.status === "no_channel") {
    return { status: "not_found", message: "Video not found." };
  }
  if (context.status !== "ok") {
    return { status: "error", message: "Could not verify creator account." };
  }

  const { supabase, profileId, channel } = context;

  // (a) Verify ownership & (b) read storage keys before row deletion
  const { data: targetRow, error: targetError } = await supabase
    .from("videos")
    .select(
      "id, channel_id, storage_key, thumbnail_storage_key, channels!channel_id(handle)",
    )
    .eq("id", normalizedId)
    .eq("profile_id", profileId)
    .maybeSingle();

  if (targetError) {
    console.error("[VEYRO] Video ownership lookup failed:", targetError.message);
    return { status: "error", message: "Could not load video for deletion." };
  }

  if (!targetRow) {
    return { status: "not_found", message: "Video not found." };
  }

  const typedTarget = targetRow as {
    id: string;
    channel_id: string;
    storage_key: string | null;
    thumbnail_storage_key: string | null;
    channels?: { handle?: string | null } | Array<{ handle?: string | null }> | null;
  };

  const { data: sessionRows } = await supabase
    .from("video_upload_sessions")
    .select("id, b2_upload_id, status")
    .eq("video_id", normalizedId)
    .eq("profile_id", profileId)
    .eq("status", "initiated");

  const initiatedSessions = (sessionRows ?? []) as Array<{
    id: string;
    b2_upload_id: string | null;
    status: string;
  }>;

  const hasB2 = hasB2ServerConfig();

  // (c) Abort any initiated multipart upload in B2 first
  if (hasB2 && typedTarget.storage_key && initiatedSessions.length > 0) {
    const { abortVideoMultipartUpload } = await import("@/lib/b2");
    for (const session of initiatedSessions) {
      if (!session.b2_upload_id) continue;
      try {
        await abortVideoMultipartUpload(
          typedTarget.storage_key,
          session.b2_upload_id,
        );
      } catch (error) {
        console.warn("[VEYRO] Best-effort multipart abort failed before delete", {
          videoId: normalizedId,
          error: error instanceof Error ? error.message : "unknown",
        });
      }
    }
  }

  // (d) Hard-delete the database row via SECURITY DEFINER RPC
  const { error: deleteRpcError } = await supabase.rpc(
    "delete_creator_video",
    {
      p_video_id: normalizedId,
    },
  );

  if (deleteRpcError) {
    console.error("[VEYRO] delete_creator_video RPC failed:", deleteRpcError.message);
    return { status: "error", message: "Could not delete the video record." };
  }

  // (e) Delete B2 objects best-effort; never fail after the row is gone
  if (hasB2) {
    const { deleteStorageObject } = await import("@/lib/b2");
    const keysToDelete = [
      typedTarget.storage_key?.trim() || null,
      typedTarget.thumbnail_storage_key?.trim() || null,
    ].filter((key): key is string => Boolean(key));

    await Promise.all(
      keysToDelete.map(async (key) => {
        try {
          await deleteStorageObject(key);
        } catch (error) {
          console.warn("[VEYRO] Best-effort B2 object cleanup failed", {
            videoId: normalizedId,
            error: error instanceof Error ? error.message : "unknown",
          });
        }
      }),
    );
  }

  const channelHandle =
    extractChannelFields(typedTarget.channels).handle ?? channel?.handle ?? null;

  revalidateVideoCaches({
    videoId: normalizedId,
    channelId: typedTarget.channel_id,
    channelHandle,
  });

  return { status: "ok", videoId: normalizedId };
}

export interface ExploreVideosResult {
  videos: FeedVideo[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  loadError: boolean;
  areaUnavailable: boolean;
}

/**
 * Fetch paginated ready + public non-Short videos for `/explore`, optionally
 * filtered by Hubli-Dharwad area and/or shared creator category.
 * Gracefully degrades if `videos.area` migration has not yet been applied.
 */
export async function getExploreVideos(options?: {
  areaSlug?: string | null;
  categorySlug?: string | null;
  page?: number;
  pageSize?: number;
}): Promise<ExploreVideosResult> {
  "use cache";
  cacheLife("minutes");

  const pageSize = Math.max(1, Math.min(20, Math.floor(options?.pageSize ?? 20)));
  const page = Math.max(1, Math.floor(options?.page ?? 1));
  const from = (page - 1) * pageSize;
  const to = from + pageSize;

  const area = getLocalAreaBySlug(options?.areaSlug);
  const category = getCreatorCategoryBySlug(options?.categorySlug);

  cacheTag("public-videos", "explore");

  const selectCols = area
    ? `${PUBLIC_VIDEO_FEED_SELECT}, area`
    : PUBLIC_VIDEO_FEED_SELECT;

  let query = publicSupabase
    .from("videos")
    .select(selectCols)
    .eq("status", "ready")
    .eq("visibility", "public")
    .eq("is_short", false)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });

  if (area) {
    query = query.eq("area", area.slug);
  }
  if (category) {
    query = query.eq("category", category.label);
  }

  const { data, error } = await query.range(from, to);

  if (error) {
    // Gracefully handle pre-migration state where `videos.area` does not exist yet
    if (area && error.code === "42703") {
      return {
        videos: [],
        page,
        pageSize,
        hasMore: false,
        loadError: false,
        areaUnavailable: true,
      };
    }

    console.error("[VEYRO] Explore feed query failed:", error.message);
    return {
      videos: [],
      page,
      pageSize,
      hasMore: false,
      loadError: true,
      areaUnavailable: false,
    };
  }

  const rows = (data ?? []) as unknown as PublicVideoRow[];
  const hasMore = rows.length > pageSize;
  const hydrated = await hydrateFeedRows(rows.slice(0, pageSize));

  return {
    videos: hydrated,
    page,
    pageSize,
    hasMore,
    loadError: false,
    areaUnavailable: false,
  };
}

export {
  likeVideo,
  recordVideoView,
  setVideoReaction,
  unlikeVideo,
} from "./engagement";
export {
  clearAllWatchHistory,
  getLikedVideos,
  getSavedVideos,
  getWatchHistory,
  recordWatchProgress,
  removeWatchHistoryItem,
  saveVideo,
  setWatchHistoryPaused,
  unsaveVideo,
} from "./library";
export {
  getPublicShortMetadata,
  getPublicShorts,
  getShortPlaybackUrl,
} from "./shorts";
