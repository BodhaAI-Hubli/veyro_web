import { cacheLife, cacheTag } from "next/cache";
import { publicSupabase } from "@/lib/supabase/public";
import { isUuid, type PublicVideoRow, type VideoQueryResult } from "@/features/videos";
import {
  PUBLIC_VIDEO_FEED_SELECT,
  hydrateFeedRows,
} from "@/features/videos/service";
import type { Channel } from "./types";

function normalizeChannelHandle(rawHandle: string): string {
  let decoded = rawHandle;
  try {
    decoded = decodeURIComponent(rawHandle);
  } catch {
    decoded = rawHandle;
  }

  return decoded.trim().replace(/^@+/, "").toLowerCase();
}

/**
 * Fetch a public channel by its unique handle (`^[a-z0-9._-]{3,30}$`).
 * Queries only public fields; never reads private profile columns.
 */
export async function getChannelByHandle(
  handle: string,
): Promise<Channel | null> {
  "use cache";
  cacheLife("minutes");

  const normalized = normalizeChannelHandle(handle);
  if (!normalized) return null;
  cacheTag("public-videos", `channel-${normalized}`);

  const { data, error } = await publicSupabase
    .from("channels")
    .select(
      "id, profile_id, channel_name, handle, description, avatar_url, banner_url, subscriber_count",
    )
    .eq("handle", normalized)
    .maybeSingle();

  if (error) {
    console.error("VEYRO channel lookup failed:", error.message);
    return null;
  }

  return (data as Channel | null) ?? null;
}

/**
 * Fetch public, ready videos belonging to a specific channel, newest first.
 */
export async function getChannelVideos(
  channelId: string,
  limit = 24,
): Promise<VideoQueryResult> {
  "use cache";
  cacheLife("minutes");

  const normalizedId = channelId.trim();
  if (!isUuid(normalizedId)) {
    return { videos: [], loadError: false };
  }
  cacheTag("public-videos", `channel-videos-${normalizedId}`);

  const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

  const { data, error } = await publicSupabase
    .from("videos")
    .select(PUBLIC_VIDEO_FEED_SELECT)
    .eq("channel_id", normalizedId)
    .eq("status", "ready")
    .eq("visibility", "public")
    .order("created_at", { ascending: false })
    .limit(safeLimit);

  if (error) {
    console.error("VEYRO channel videos lookup failed:", error.message);
    return { videos: [], loadError: true };
  }

  const rows = (data ?? []) as PublicVideoRow[];

  return {
    videos: await hydrateFeedRows(rows),
    loadError: false,
  };
}

export {
  getChannelViewerState,
  getUserSubscriptionsFeed,
  subscribeToChannel,
  unsubscribeFromChannel,
} from "./subscriptions";
