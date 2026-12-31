import { auth } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { resolveChannelImageUrl } from "./image-url";

export interface DashboardWindowMetrics {
  currentViews: number;
  prevViews: number;
  currentSubscribers: number;
  prevSubscribers: number;
  currentLikes: number;
  prevLikes: number;
  totalViews: number;
  totalSubscribers: number;
  readyVideoCount: number;
}

export interface DashboardLatestComment {
  id: string;
  videoId: string;
  videoTitle: string;
  body: string;
  createdAt: string;
}

export interface DashboardChecklist {
  hasAvatar: boolean;
  hasArea: boolean;
  hasReadyVideo: boolean;
}

export interface CreatorDashboardExtras {
  metrics: DashboardWindowMetrics | null;
  metricsUnavailable: boolean;
  latestComments: DashboardLatestComment[];
  checklist: DashboardChecklist;
  avatarUrl: string | null;
}

function toInt(val: unknown): number {
  const num = Number(val ?? 0);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

export async function getCreatorDashboardExtras(): Promise<CreatorDashboardExtras> {
  const fallback: CreatorDashboardExtras = {
    metrics: null,
    metricsUnavailable: true,
    latestComments: [],
    checklist: { hasAvatar: false, hasArea: false, hasReadyVideo: false },
    avatarUrl: null,
  };

  const { userId } = await auth();
  if (!userId) return fallback;

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) return fallback;

    const channelRes = await supabase
      .from("channels")
      .select("id, avatar_url, avatar_storage_key, area")
      .eq("profile_id", profileId)
      .maybeSingle();

    let channelRow: unknown = channelRes.data;
    if (channelRes.error?.code === "42703") {
      // Fallback 1: tolerate missing avatar_storage_key (20261229).
      const fallback20261228 = await supabase
        .from("channels")
        .select("id, avatar_url, area")
        .eq("profile_id", profileId)
        .maybeSingle();

      if (!fallback20261228.error) {
        channelRow = fallback20261228.data;
      } else if (fallback20261228.error.code === "42703") {
        // Fallback 2: tolerate missing area (20261228).
        const baseFallback = await supabase
          .from("channels")
          .select("id, avatar_url")
          .eq("profile_id", profileId)
          .maybeSingle();
        channelRow = baseFallback.data;
      }
    }

    const typedChannel = channelRow as {
      id?: string;
      avatar_url?: string | null;
      avatar_storage_key?: string | null;
      area?: string | null;
    } | null;

    if (!typedChannel?.id) return fallback;

    const avatarUrl = resolveChannelImageUrl(
      typedChannel.avatar_storage_key,
      typedChannel.avatar_url,
    );

    const [rpcRes, readyRes, ownedVideosRes] = await Promise.all([
      typeof supabase.rpc === "function"
        ? supabase.rpc("get_creator_dashboard_summary", { p_days: 28 })
        : Promise.resolve({ data: null, error: { code: "PGRST202", message: "missing" } }),
      supabase
        .from("videos")
        .select("id", { count: "exact", head: true })
        .eq("profile_id", profileId)
        .eq("status", "ready"),
      supabase
        .from("videos")
        .select("id, title")
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);

    let metrics: DashboardWindowMetrics | null = null;
    let metricsUnavailable = false;

    if (rpcRes.error || !rpcRes.data) {
      metricsUnavailable = true;
    } else {
      const row = (
        Array.isArray(rpcRes.data) ? rpcRes.data[0] : rpcRes.data
      ) as Record<string, unknown> | undefined;
      if (row) {
        metrics = {
          currentViews: toInt(row.current_views),
          prevViews: toInt(row.prev_views),
          currentSubscribers: toInt(row.current_subscribers),
          prevSubscribers: toInt(row.prev_subscribers),
          currentLikes: toInt(row.current_likes),
          prevLikes: toInt(row.prev_likes),
          totalViews: toInt(row.total_views),
          totalSubscribers: toInt(row.total_subscribers),
          readyVideoCount: toInt(row.ready_video_count),
        };
      } else {
        metricsUnavailable = true;
      }
    }

    const ownedVideos = (ownedVideosRes.data ?? []) as Array<{
      id: string;
      title: string;
    }>;
    const titleById = new Map(ownedVideos.map((v) => [v.id, v.title]));
    let latestComments: DashboardLatestComment[] = [];

    if (ownedVideos.length > 0) {
      const { data: commentRows } = await supabase
        .from("comments")
        .select("id, video_id, body, created_at")
        .in(
          "video_id",
          ownedVideos.map((v) => v.id),
        )
        .order("created_at", { ascending: false })
        .limit(5);

      latestComments = (
        (commentRows ?? []) as Array<{
          id: string;
          video_id: string;
          body: string;
          created_at: string;
        }>
      ).map((c) => ({
        id: c.id,
        videoId: c.video_id,
        videoTitle: titleById.get(c.video_id) ?? "Video",
        body: c.body,
        createdAt: c.created_at,
      }));
    }

    const hasReadyVideo =
      (metrics ? metrics.readyVideoCount > 0 : false) ||
      (typeof readyRes.count === "number" && readyRes.count > 0);

    return {
      metrics,
      metricsUnavailable,
      latestComments,
      checklist: {
        hasAvatar: Boolean(avatarUrl),
        hasArea: Boolean(typedChannel.area?.trim()),
        hasReadyVideo,
      },
      avatarUrl,
    };
  } catch (error) {
    console.error("[VEYRO] getCreatorDashboardExtras failed:", error);
    return fallback;
  }
}
