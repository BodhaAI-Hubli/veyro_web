import { cacheLife, cacheTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { getRegionBySlug } from "@/config/regions";
import { publicSupabase } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  GetPublicShortsResult,
  GetShortPlaybackResult,
  PublicVideoRow,
  ShortFeedItem,
  VideoReactionValue,
  WatchVideoMetadata,
} from "./types";
import { isUuid, toFeedVideo } from "./utils";
import { hasB2ServerConfig, resolvePublicThumbnailUrl } from "./service";

export const MAX_SHORTS_PAGE_SIZE = 10;
const DEFAULT_SHORTS_PAGE_SIZE = 8;

const SHORTS_FEED_SELECT =
  "id, title, status, visibility, description, category, language, region, tags, thumbnail_url, thumbnail_storage_key, created_at, view_count, like_count, comment_count, comments_enabled, profile_id, channel_id, storage_key, duration_seconds, is_short, width, height, channels!channel_id(channel_name, handle, avatar_url, avatar_storage_key, subscriber_count)";

interface ShortDbRow extends PublicVideoRow {
  profile_id: string;
  channel_id: string;
  storage_key: string;
  duration_seconds: number | null;
  is_short: boolean;
  width: number | null;
  height: number | null;
}

export function clampShortsPage(rawPage: number | string | null | undefined): number {
  const num =
    typeof rawPage === "number"
      ? rawPage
      : typeof rawPage === "string"
        ? Number.parseInt(rawPage, 10)
        : 1;
  return Number.isFinite(num) && num >= 1 ? Math.floor(num) : 1;
}

export function clampShortsPageSize(
  rawSize: number | string | null | undefined,
): number {
  const num =
    typeof rawSize === "number"
      ? rawSize
      : typeof rawSize === "string"
        ? Number.parseInt(rawSize, 10)
        : DEFAULT_SHORTS_PAGE_SIZE;
  if (!Number.isFinite(num)) return DEFAULT_SHORTS_PAGE_SIZE;
  return Math.max(1, Math.min(MAX_SHORTS_PAGE_SIZE, Math.floor(num)));
}

function toSafeInt(value: number | null | undefined): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

async function hydrateShortRows(
  rows: ShortDbRow[],
  viewerProfileId: string | null,
  reactionByVideoId: Map<string, VideoReactionValue>,
  savedVideoIds: Set<string>,
  subscribedChannelIds: Set<string>,
): Promise<ShortFeedItem[]> {
  const b2Ready = hasB2ServerConfig();
  const { createVideoPlaybackUrl } = b2Ready
    ? await import("@/lib/b2")
    : { createVideoPlaybackUrl: null };

  return Promise.all(
    rows.map(async (row) => {
      const normalized = toFeedVideo(row);
      const [thumbnailUrl, playbackUrl] = await Promise.all([
        resolvePublicThumbnailUrl(row),
        createVideoPlaybackUrl && row.storage_key?.trim()
          ? createVideoPlaybackUrl(row.storage_key.trim()).catch((error) => {
              console.warn("[VEYRO] Short playback URL signing failed:", error);
              return null;
            })
          : Promise.resolve(null),
      ]);

      const channelObj = Array.isArray(row.channels)
        ? row.channels[0]
        : row.channels;
      const reaction = reactionByVideoId.get(row.id) ?? 0;

      return {
        ...normalized,
        thumbnail_url: thumbnailUrl,
        profile_id: row.profile_id,
        channel_id: row.channel_id,
        storage_key: row.storage_key,
        playback_url: playbackUrl,
        commentCount: toSafeInt(row.comment_count),
        commentsEnabled: row.comments_enabled !== false,
        likedByViewer: reaction === 1,
        viewerReaction: reaction,
        savedByViewer: savedVideoIds.has(row.id),
        subscribedByViewer: subscribedChannelIds.has(row.channel_id),
        channelSubscriberCount: toSafeInt(channelObj?.subscriber_count),
        isOwnChannel: Boolean(
          viewerProfileId && viewerProfileId === row.profile_id,
        ),
        is_short: true,
        duration_seconds:
          typeof row.duration_seconds === "number" &&
          Number.isFinite(row.duration_seconds)
            ? Math.max(1, Math.floor(row.duration_seconds))
            : null,
        width: typeof row.width === "number" ? row.width : null,
        height: typeof row.height === "number" ? row.height : null,
      };
    }),
  );
}

/**
 * Fetch paginated ready + public Shorts (`is_short = true`), prioritizing the
 * viewer's district first on page 1 when provided, then remaining Shorts newest first.
 * Page size is strictly capped at 10 server-side.
 */
export async function getPublicShorts(options?: {
  page?: number | string | null;
  pageSize?: number | string | null;
  initialShortId?: string | null;
  region?: string | null;
  excludeIds?: readonly string[];
}): Promise<GetPublicShortsResult> {
  const page = clampShortsPage(options?.page);
  const pageSize = clampShortsPageSize(options?.pageSize);
  const requestedId = options?.initialShortId?.trim() ?? "";
  const validRequestedId =
    page === 1 && isUuid(requestedId) ? requestedId : null;
  const district = getRegionBySlug(options?.region);
  const excludeSet = new Set(
    (options?.excludeIds ?? [])
      .map((id) => id.trim())
      .filter((id) => isUuid(id))
      .slice(0, 60),
  );

  const { userId } = await auth();
  const isSignedIn = Boolean(userId);

  try {
    const from = (page - 1) * pageSize;
    const fetchBuffer = excludeSet.size > 0 ? Math.min(20, pageSize + excludeSet.size) : pageSize;
    const to = from + fetchBuffer; // fetch extra row(s) to compute hasMore cleanly

    const { data, error } = await publicSupabase
      .from("videos")
      .select(SHORTS_FEED_SELECT)
      .eq("status", "ready")
      .eq("visibility", "public")
      .eq("is_short", true)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);

    if (error) {
      console.error("[VEYRO] getPublicShorts query failed:", error.message);
      return {
        status: "error",
        shorts: [],
        page,
        pageSize,
        hasMore: false,
        isSignedIn,
      };
    }

    const rawRows = ((data ?? []) as ShortDbRow[]).filter(
      (row) => !excludeSet.has(row.id),
    );
    let hasMore = rawRows.length > pageSize;
    let orderedRows = rawRows.slice(0, pageSize);

    // On page 1 with a chosen district, place matching local Shorts first.
    if (page === 1 && district) {
      const { data: districtData } = await publicSupabase
        .from("videos")
        .select(SHORTS_FEED_SELECT)
        .eq("status", "ready")
        .eq("visibility", "public")
        .eq("is_short", true)
        .eq("region", district.slug)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(0, pageSize);

      const districtRows = ((districtData ?? []) as ShortDbRow[]).filter(
        (row) => !excludeSet.has(row.id),
      );

      if (districtRows.length > 0) {
        const seen = new Set<string>();
        const merged: ShortDbRow[] = [];
        for (const row of [...districtRows, ...rawRows]) {
          if (seen.has(row.id)) continue;
          seen.add(row.id);
          merged.push(row);
        }
        hasMore = merged.length > pageSize || rawRows.length > pageSize;
        orderedRows = merged.slice(0, pageSize);
      }
    }

    if (validRequestedId) {
      const existingIndex = orderedRows.findIndex(
        (item) => item.id === validRequestedId,
      );
      if (existingIndex > 0) {
        const [target] = orderedRows.splice(existingIndex, 1);
        orderedRows = [target, ...orderedRows];
      } else if (existingIndex === -1) {
        const { data: pinnedRow } = await publicSupabase
          .from("videos")
          .select(SHORTS_FEED_SELECT)
          .eq("id", validRequestedId)
          .eq("status", "ready")
          .eq("visibility", "public")
          .eq("is_short", true)
          .maybeSingle();

        if (pinnedRow) {
          orderedRows = [pinnedRow as ShortDbRow, ...orderedRows].slice(
            0,
            pageSize,
          );
        }
      }
    }

    let viewerProfileId: string | null = null;
    const reactionByVideoId = new Map<string, VideoReactionValue>();
    const savedVideoIds = new Set<string>();
    const subscribedChannelIds = new Set<string>();

    if (userId && orderedRows.length > 0) {
      try {
        const serverClient = await createServerSupabaseClient();
        const { data: profile } = await serverClient
          .from("profiles")
          .select("id")
          .eq("clerk_user_id", userId)
          .maybeSingle();

        viewerProfileId = (profile as { id?: string } | null)?.id ?? null;

        if (viewerProfileId) {
          const videoIds = orderedRows.map((r) => r.id);
          const channelIds = [
            ...new Set(orderedRows.map((r) => r.channel_id).filter(Boolean)),
          ];

          const [{ data: likeRows }, { data: savedRows }, { data: subRows }] =
            await Promise.all([
              serverClient
                .from("likes")
                .select("video_id, value")
                .eq("profile_id", viewerProfileId)
                .in("video_id", videoIds),
              serverClient
                .from("saved_videos")
                .select("video_id")
                .eq("profile_id", viewerProfileId)
                .in("video_id", videoIds),
              serverClient
                .from("subscriptions")
                .select("channel_id")
                .eq("profile_id", viewerProfileId)
                .in("channel_id", channelIds),
            ]);

          for (const row of (likeRows ?? []) as Array<{
            video_id: string;
            value?: unknown;
          }>) {
            if (row.value === 1 || row.value === -1) {
              reactionByVideoId.set(row.video_id, row.value);
            }
          }
          for (const row of (savedRows ?? []) as Array<{ video_id: string }>) {
            savedVideoIds.add(row.video_id);
          }
          for (const row of (subRows ?? []) as Array<{ channel_id: string }>) {
            subscribedChannelIds.add(row.channel_id);
          }
        }
      } catch {
        // Non-fatal: fall back to public unpersonalized Short actions
      }
    }

    const shorts = await hydrateShortRows(
      orderedRows,
      viewerProfileId,
      reactionByVideoId,
      savedVideoIds,
      subscribedChannelIds,
    );

    return {
      status: "ok",
      shorts,
      page,
      pageSize,
      hasMore,
      isSignedIn,
    };
  } catch (error) {
    console.error("[VEYRO] getPublicShorts failed:", error);
    return {
      status: "error",
      shorts: [],
      page,
      pageSize,
      hasMore: false,
      isSignedIn,
    };
  }
}

/**
 * Re-verify that a Short is ready + public + is_short = true before issuing a fresh signed playback URL.
 */
export async function getShortPlaybackUrl(
  videoId: string,
): Promise<GetShortPlaybackResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found" };
  }

  try {
    const { data, error } = await publicSupabase
      .from("videos")
      .select("id, storage_key, status, visibility, is_short")
      .eq("id", normalizedId)
      .eq("status", "ready")
      .eq("visibility", "public")
      .eq("is_short", true)
      .maybeSingle();

    if (error || !data) {
      return { status: "not_found" };
    }

    const row = data as { storage_key?: string | null };
    const storageKey = row.storage_key?.trim();
    if (!storageKey || !hasB2ServerConfig()) {
      return { status: "error" };
    }

    const { createVideoPlaybackUrl } = await import("@/lib/b2");
    const playbackUrl = await createVideoPlaybackUrl(storageKey);

    return { status: "ok", playbackUrl };
  } catch (error) {
    console.error("[VEYRO] getShortPlaybackUrl failed:", error);
    return { status: "error" };
  }
}

/**
 * Public-only cached metadata lookup for `/shorts/[videoId]` generateMetadata.
 * Never returns private, unlisted, draft, or non-Short videos.
 */
export async function getPublicShortMetadata(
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
    .select("id, title, description, thumbnail_url, thumbnail_storage_key, visibility")
    .eq("id", normalizedId)
    .eq("status", "ready")
    .eq("visibility", "public")
    .eq("is_short", true)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  const row = data as Pick<
    PublicVideoRow,
    "id" | "title" | "description" | "thumbnail_url" | "thumbnail_storage_key" | "visibility"
  >;

  return {
    id: row.id,
    title: row.title,
    description: row.description ?? null,
    thumbnail_url: await resolvePublicThumbnailUrl(row),
    visibility: row.visibility,
  };
}
