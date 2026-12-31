import { cacheLife, cacheTag } from "next/cache";
import { publicSupabase } from "@/lib/supabase/public";
import type { FeedVideo, PublicVideoRow } from "@/features/videos/types";
import { isUuid } from "@/features/videos/utils";
import {
  PUBLIC_VIDEO_FEED_SELECT,
  hydrateFeedRows,
} from "@/features/videos/hydration";
import type {
  ChannelHomeShelves,
  ChannelStats,
  ChannelTab,
  ChannelVideoSort,
  ChannelTabVideosResult,
} from "./types";

export const CHANNEL_PAGE_SIZE = 20;

export function normalizeChannelTab(
  raw: string | string[] | null | undefined,
): ChannelTab {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (value === "videos" || value === "shorts" || value === "about") {
    return value;
  }
  return "home";
}

export function normalizeChannelVideoSort(
  raw: string | string[] | null | undefined,
): ChannelVideoSort {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (value === "popular" || value === "oldest") {
    return value;
  }
  return "latest";
}

export function escapeChannelSearchTerm(raw: string): string {
  return raw.trim().replace(/[\\%_]/g, (char) => `\\${char}`);
}

export function formatJoinedDate(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(parsed);
}

/**
 * Compute real public video/Short counts and total view sum for a channel.
 * Never invents numbers; sums stored `view_count` across ready public videos.
 */
export async function getChannelStats(channelId: string): Promise<ChannelStats> {
  "use cache";
  cacheLife("minutes");

  const normalizedId = channelId.trim();
  if (!isUuid(normalizedId)) {
    return { videoCount: 0, shortCount: 0, totalViews: 0 };
  }
  cacheTag("public-videos", `channel-videos-${normalizedId}`);

  const { data, error } = await publicSupabase
    .from("videos")
    .select("is_short, view_count")
    .eq("channel_id", normalizedId)
    .eq("status", "ready")
    .eq("visibility", "public");

  if (error || !data) {
    return { videoCount: 0, shortCount: 0, totalViews: 0 };
  }

  let videoCount = 0;
  let shortCount = 0;
  let totalViews = 0;

  for (const row of data as Array<{ is_short?: boolean | null; view_count?: number | string | null }>) {
    if (row.is_short) {
      shortCount += 1;
    } else {
      videoCount += 1;
    }
    const views = Number(row.view_count ?? 0);
    if (Number.isFinite(views) && views > 0) {
      totalViews += Math.floor(views);
    }
  }

  return { videoCount, shortCount, totalViews };
}

/**
 * Fetch Home tab shelves for a public channel: optional featured video (only
 * if ready, public, and owned by this channel), Latest (6), Popular (6), Shorts (8).
 */
export async function getChannelHomeShelves(
  channelId: string,
  featuredVideoId?: string | null,
): Promise<ChannelHomeShelves> {
  "use cache";
  cacheLife("minutes");

  const normalizedId = channelId.trim();
  if (!isUuid(normalizedId)) {
    return {
      featuredVideo: null,
      latestVideos: [],
      popularVideos: [],
      shorts: [],
      loadError: false,
    };
  }
  cacheTag("public-videos", `channel-videos-${normalizedId}`);

  const validFeaturedId =
    featuredVideoId && isUuid(featuredVideoId) ? featuredVideoId.trim() : null;

  const [featuredRes, latestRes, popularRes, shortsRes] = await Promise.all([
    validFeaturedId
      ? publicSupabase
          .from("videos")
          .select(PUBLIC_VIDEO_FEED_SELECT)
          .eq("id", validFeaturedId)
          .eq("channel_id", normalizedId)
          .eq("status", "ready")
          .eq("visibility", "public")
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    publicSupabase
      .from("videos")
      .select(PUBLIC_VIDEO_FEED_SELECT)
      .eq("channel_id", normalizedId)
      .eq("status", "ready")
      .eq("visibility", "public")
      .eq("is_short", false)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(6),
    publicSupabase
      .from("videos")
      .select(PUBLIC_VIDEO_FEED_SELECT)
      .eq("channel_id", normalizedId)
      .eq("status", "ready")
      .eq("visibility", "public")
      .eq("is_short", false)
      .order("view_count", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(6),
    publicSupabase
      .from("videos")
      .select(PUBLIC_VIDEO_FEED_SELECT)
      .eq("channel_id", normalizedId)
      .eq("status", "ready")
      .eq("visibility", "public")
      .eq("is_short", true)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(8),
  ]);

  if (latestRes.error && popularRes.error && shortsRes.error) {
    console.error(
      "[VEYRO] Channel home shelves query failed:",
      latestRes.error.message,
    );
    return {
      featuredVideo: null,
      latestVideos: [],
      popularVideos: [],
      shorts: [],
      loadError: true,
    };
  }

  const featuredRows = featuredRes.data
    ? [featuredRes.data as PublicVideoRow]
    : [];

  const [featuredHydrated, latestVideos, popularVideos, shorts] =
    await Promise.all([
      hydrateFeedRows(featuredRows),
      hydrateFeedRows((latestRes.data ?? []) as PublicVideoRow[]),
      hydrateFeedRows((popularRes.data ?? []) as PublicVideoRow[]),
      hydrateFeedRows((shortsRes.data ?? []) as PublicVideoRow[]),
    ]);

  const rawFeatured = featuredHydrated[0] ?? null;
  const featuredVideo: FeedVideo | null =
    rawFeatured &&
    rawFeatured.channel_id === normalizedId &&
    rawFeatured.status === "ready" &&
    rawFeatured.visibility === "public"
      ? rawFeatured
      : null;

  return {
    featuredVideo,
    latestVideos,
    popularVideos,
    shorts,
    loadError: false,
  };
}

/**
 * Fetch paginated Videos or Shorts for a public channel with sort and optional
 * title search scoped strictly to that channel. Page size capped at 20.
 */
export async function getChannelTabVideos(
  channelId: string,
  options: {
    kind: "videos" | "shorts";
    sort?: ChannelVideoSort;
    search?: string | null;
    page?: number;
    pageSize?: number;
  },
): Promise<ChannelTabVideosResult> {
  "use cache";
  cacheLife("minutes");

  const normalizedId = channelId.trim();
  const pageSize = Math.max(
    1,
    Math.min(CHANNEL_PAGE_SIZE, Math.floor(options.pageSize ?? CHANNEL_PAGE_SIZE)),
  );
  const page = Math.max(1, Math.floor(options.page ?? 1));

  if (!isUuid(normalizedId)) {
    return { videos: [], page, pageSize, hasMore: false, loadError: false };
  }
  cacheTag("public-videos", `channel-videos-${normalizedId}`);

  const sort = options.sort ?? "latest";
  const from = (page - 1) * pageSize;
  const to = from + pageSize; // fetch 1 extra row for hasMore

  let query = publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("channel_id", normalizedId)
    .eq("status", "ready")
    .eq("visibility", "public")
    .eq("is_short", options.kind === "shorts");

  const cleanedSearch = options.search?.trim() ?? "";
  if (cleanedSearch) {
    query = query.ilike("title", `%${escapeChannelSearchTerm(cleanedSearch)}%`);
  }

  if (sort === "popular") {
    query = query
      .order("view_count", { ascending: false })
      .order("created_at", { ascending: false });
  } else if (sort === "oldest") {
    query = query
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
  } else {
    query = query
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
  }

  const { data, error } = await query.range(from, to);

  if (error) {
    console.error("[VEYRO] Channel tab videos query failed:", error.message);
    return { videos: [], page, pageSize, hasMore: false, loadError: true };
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
