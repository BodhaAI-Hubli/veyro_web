import { auth } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export type AnalyticsRangeDays = 7 | 28 | 90;

export interface DailyAnalyticsPoint {
  day: string;
  views: number;
  newSubscribers: number;
  likes: number;
  comments: number;
}

export interface TopAnalyticsVideo {
  id: string;
  title: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  isShort: boolean;
}

export interface CreatorAnalyticsResult {
  status: "ok" | "unauthenticated" | "no_channel" | "unavailable" | "error";
  rangeDays: AnalyticsRangeDays;
  series: DailyAnalyticsPoint[];
  totals: {
    views: number;
    newSubscribers: number;
    likes: number;
    comments: number;
  };
  topVideos: TopAnalyticsVideo[];
}

export function normalizeAnalyticsRange(
  raw?: string | string[] | null,
): AnalyticsRangeDays {
  const val = (Array.isArray(raw) ? raw[0] : raw)?.trim();
  if (val === "7") return 7;
  if (val === "90") return 90;
  return 28;
}

function toSafeInt(val: unknown): number {
  const num = Number(val ?? 0);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

export async function getCreatorDailyAnalytics(
  rawRange?: string | string[] | null,
): Promise<CreatorAnalyticsResult> {
  const rangeDays = normalizeAnalyticsRange(rawRange);
  const emptyTotals = { views: 0, newSubscribers: 0, likes: 0, comments: 0 };

  const { userId } = await auth();
  if (!userId) {
    return {
      status: "unauthenticated",
      rangeDays,
      series: [],
      totals: emptyTotals,
      topVideos: [],
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return {
        status: "no_channel",
        rangeDays,
        series: [],
        totals: emptyTotals,
        topVideos: [],
      };
    }

    const { data: channel } = await supabase
      .from("channels")
      .select("id")
      .eq("profile_id", profileId)
      .maybeSingle();

    if (!channel) {
      return {
        status: "no_channel",
        rangeDays,
        series: [],
        totals: emptyTotals,
        topVideos: [],
      };
    }

    const [rpcRes, topRes] = await Promise.all([
      typeof supabase.rpc === "function"
        ? supabase.rpc("get_creator_daily_analytics", { p_days: rangeDays })
        : Promise.resolve({
            data: null,
            error: { code: "PGRST202", message: "missing" },
          }),
      supabase
        .from("videos")
        .select("id, title, view_count, like_count, comment_count, is_short")
        .eq("profile_id", profileId)
        .eq("status", "ready")
        .order("view_count", { ascending: false })
        .limit(5),
    ]);

    const topVideos: TopAnalyticsVideo[] = (
      (topRes.data ?? []) as Array<{
        id: string;
        title: string;
        view_count: number | null;
        like_count: number | null;
        comment_count: number | null;
        is_short?: boolean | null;
      }>
    ).map((row) => ({
      id: row.id,
      title: row.title,
      viewCount: toSafeInt(row.view_count),
      likeCount: toSafeInt(row.like_count),
      commentCount: toSafeInt(row.comment_count),
      isShort: Boolean(row.is_short),
    }));

    if (rpcRes.error) {
      if (rpcRes.error.code === "PGRST202" || rpcRes.error.code === "42883") {
        return {
          status: "unavailable",
          rangeDays,
          series: [],
          totals: emptyTotals,
          topVideos,
        };
      }
      console.error("[VEYRO] get_creator_daily_analytics failed:", rpcRes.error.message);
      return {
        status: "error",
        rangeDays,
        series: [],
        totals: emptyTotals,
        topVideos,
      };
    }

    const series: DailyAnalyticsPoint[] = (
      Array.isArray(rpcRes.data) ? rpcRes.data : []
    ).map((row: Record<string, unknown>) => ({
      day: String(row.day ?? ""),
      views: toSafeInt(row.views),
      newSubscribers: toSafeInt(row.new_subscribers),
      likes: toSafeInt(row.likes),
      comments: toSafeInt(row.comments),
    }));

    const totals = series.reduce(
      (acc, point) => ({
        views: acc.views + point.views,
        newSubscribers: acc.newSubscribers + point.newSubscribers,
        likes: acc.likes + point.likes,
        comments: acc.comments + point.comments,
      }),
      emptyTotals,
    );

    return {
      status: "ok",
      rangeDays,
      series,
      totals,
      topVideos,
    };
  } catch (error) {
    console.error("[VEYRO] getCreatorDailyAnalytics threw:", error);
    return {
      status: "error",
      rangeDays,
      series: [],
      totals: emptyTotals,
      topVideos: [],
    };
  }
}
