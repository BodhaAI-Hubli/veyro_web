import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { PUBLIC_VIDEO_FEED_SELECT, hydrateFeedRows } from "./hydration";
import type {
  HistoryVideoItem,
  LikedVideoItem,
  MutateHistoryResult,
  PagedLibraryResult,
  PublicVideoRow,
  RecordWatchProgressResult,
  SaveVideoResult,
  SavedVideoItem,
} from "./types";
import { canWatchVideo, isUuid } from "./utils";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PROGRESS_SECONDS = 86_400;

interface AuthenticatedProfileContext {
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  profileId: string;
  watchHistoryPaused: boolean;
}

async function resolveProfileContext(): Promise<
  | { status: "ok"; context: AuthenticatedProfileContext }
  | { status: "unauthenticated" | "no_profile" | "error"; message: string }
> {
  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Sign in to continue." };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("id, watch_history_paused")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (error) {
      // Fall back to reading only id if migration adding watch_history_paused is not yet applied
      const fallback = await supabase
        .from("profiles")
        .select("id")
        .eq("clerk_user_id", userId)
        .maybeSingle();

      if (fallback.error) {
        console.error(
          "[VEYRO] Library profile lookup failed:",
          fallback.error.message,
        );
        return { status: "error", message: "Could not verify your profile." };
      }

      const fallbackId = (fallback.data as { id?: string } | null)?.id;
      if (!fallbackId) {
        return {
          status: "no_profile",
          message: "Finish setting up your profile first.",
        };
      }

      return {
        status: "ok",
        context: {
          supabase,
          profileId: fallbackId,
          watchHistoryPaused: false,
        },
      };
    }

    const row = profile as {
      id?: string;
      watch_history_paused?: boolean | null;
    } | null;

    if (!row?.id) {
      return {
        status: "no_profile",
        message: "Finish setting up your profile first.",
      };
    }

    return {
      status: "ok",
      context: {
        supabase,
        profileId: row.id,
        watchHistoryPaused: Boolean(row.watch_history_paused),
      },
    };
  } catch (error) {
    console.error("[VEYRO] resolveProfileContext failed:", error);
    return { status: "error", message: "Could not verify your profile." };
  }
}

async function verifySaveableVideo(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  videoId: string,
  profileId: string,
): Promise<"ok" | "not_found" | "forbidden" | "error"> {
  const { data, error } = await supabase
    .from("videos")
    .select("id, profile_id, status, visibility")
    .eq("id", videoId)
    .maybeSingle();

  if (error) {
    console.error("[VEYRO] Save target lookup failed:", error.message);
    return "error";
  }

  if (!data) {
    return "not_found";
  }

  const row = data as {
    id: string;
    profile_id: string;
    status: string;
    visibility: string;
  };

  if (!canWatchVideo(row, profileId)) {
    return "forbidden";
  }

  return "ok";
}

/**
 * Save a video to Watch later (`saved_videos`) under RLS.
 * Treats duplicate 23505 as already saved and maps the 500-item trigger cap to `cap_reached`.
 */
export async function saveVideo(videoId: string): Promise<SaveVideoResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Video not found." };
  }

  const resolved = await resolveProfileContext();
  if (resolved.status !== "ok") {
    return { status: resolved.status, message: resolved.message };
  }

  const { supabase, profileId } = resolved.context;
  const check = await verifySaveableVideo(supabase, normalizedId, profileId);
  if (check === "not_found") {
    return { status: "not_found", message: "Video not found." };
  }
  if (check === "forbidden") {
    return { status: "forbidden", message: "Cannot save this video." };
  }
  if (check === "error") {
    return { status: "error", message: "Could not verify video." };
  }

  const { error } = await supabase.from("saved_videos").insert({
    profile_id: profileId,
    video_id: normalizedId,
  });

  if (error) {
    if (error.code === "23505") {
      return { status: "ok", saved: true };
    }

    if (
      error.code === "P0001" ||
      (error.message ?? "").toLowerCase().includes("limit of 500")
    ) {
      return {
        status: "cap_reached",
        message: "Watch later is full (500 videos max). Remove one to save more.",
      };
    }

    if (error.code === "42501") {
      return { status: "forbidden", message: "Cannot save this video." };
    }

    console.error("[VEYRO] saved_videos insert failed:", error.message);
    return { status: "error", message: "Could not save video right now." };
  }

  revalidatePath("/library");
  revalidatePath(`/watch/${normalizedId}`);
  revalidateTag(`video-${normalizedId}`, { expire: 0 });

  return { status: "ok", saved: true };
}

/**
 * Remove a video from Watch later (`saved_videos`) under owner-only RLS.
 */
export async function unsaveVideo(videoId: string): Promise<SaveVideoResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Video not found." };
  }

  const resolved = await resolveProfileContext();
  if (resolved.status !== "ok") {
    return { status: resolved.status, message: resolved.message };
  }

  const { supabase, profileId } = resolved.context;

  const { error } = await supabase
    .from("saved_videos")
    .delete()
    .eq("profile_id", profileId)
    .eq("video_id", normalizedId);

  if (error) {
    if (error.code === "42501") {
      return { status: "forbidden", message: "Cannot update saved videos." };
    }
    console.error("[VEYRO] saved_videos delete failed:", error.message);
    return { status: "error", message: "Could not remove saved video right now." };
  }

  revalidatePath("/library");
  revalidatePath(`/watch/${normalizedId}`);
  revalidateTag(`video-${normalizedId}`, { expire: 0 });

  return { status: "ok", saved: false };
}

interface JoinedVideoEnvelope {
  video_id: string;
  created_at: string;
  videos:
    | (PublicVideoRow & { profile_id?: string | null })
    | Array<PublicVideoRow & { profile_id?: string | null }>
    | null;
}

interface JoinedHistoryEnvelope extends JoinedVideoEnvelope {
  progress_seconds: number;
  last_watched_at: string;
}

function unwrapJoinedVideo(
  raw: JoinedVideoEnvelope["videos"],
): (PublicVideoRow & { profile_id?: string | null }) | null {
  if (Array.isArray(raw)) {
    return raw[0] ?? null;
  }
  return raw ?? null;
}

/**
 * List Watch later saved videos for the signed-in viewer, newest first, paged 20.
 */
export async function getSavedVideos(options?: {
  page?: number;
  pageSize?: number;
}): Promise<PagedLibraryResult<SavedVideoItem>> {
  const pageSize = Math.max(
    1,
    Math.min(DEFAULT_PAGE_SIZE, Math.floor(options?.pageSize ?? DEFAULT_PAGE_SIZE)),
  );
  const requestedPage = Math.max(1, Math.floor(options?.page ?? 1));

  const resolved = await resolveProfileContext();
  if (resolved.status === "unauthenticated") {
    return {
      status: "unauthenticated",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }
  if (resolved.status === "no_profile") {
    return {
      status: "ok",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }
  if (resolved.status !== "ok") {
    return {
      status: "error",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }

  const { supabase, profileId } = resolved.context;

  const { count, error: countError } = await supabase
    .from("saved_videos")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", profileId);

  if (countError) {
    console.error("[VEYRO] Watch later count failed:", countError.message);
    return {
      status: "error",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }

  const totalCount = typeof count === "number" ? Math.max(0, count) : 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  if (totalCount === 0) {
    return {
      status: "ok",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }

  const from = (currentPage - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error } = await supabase
    .from("saved_videos")
    .select(`video_id, created_at, videos(profile_id, ${PUBLIC_VIDEO_FEED_SELECT})`)
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    console.error("[VEYRO] Watch later list failed:", error.message);
    return {
      status: "error",
      items: [],
      page: currentPage,
      pageSize,
      totalCount,
      totalPages,
      hasMore: false,
    };
  }

  const envelopes = (data ?? []) as JoinedVideoEnvelope[];
  const eligible: Array<{
    savedAt: string;
    row: PublicVideoRow;
  }> = [];

  for (const env of envelopes) {
    const vid = unwrapJoinedVideo(env.videos);
    if (!vid) continue;
    if (
      !canWatchVideo(
        {
          profile_id: vid.profile_id ?? "",
          status: vid.status,
          visibility: vid.visibility,
        },
        profileId,
      )
    ) {
      continue;
    }
    eligible.push({ savedAt: env.created_at, row: vid });
  }

  const hydrated = await hydrateFeedRows(eligible.map((item) => item.row));
  const items: SavedVideoItem[] = hydrated.map((video, index) => ({
    ...video,
    saved_at: eligible[index]?.savedAt ?? "",
  }));

  return {
    status: "ok",
    items,
    page: currentPage,
    pageSize,
    totalCount,
    totalPages,
    hasMore: currentPage < totalPages,
  };
}

/**
 * List videos liked (`value = 1`) by the signed-in viewer, newest first, paged 20.
 */
export async function getLikedVideos(options?: {
  page?: number;
  pageSize?: number;
}): Promise<PagedLibraryResult<LikedVideoItem>> {
  const pageSize = Math.max(
    1,
    Math.min(DEFAULT_PAGE_SIZE, Math.floor(options?.pageSize ?? DEFAULT_PAGE_SIZE)),
  );
  const requestedPage = Math.max(1, Math.floor(options?.page ?? 1));

  const resolved = await resolveProfileContext();
  if (resolved.status === "unauthenticated") {
    return {
      status: "unauthenticated",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }
  if (resolved.status === "no_profile") {
    return {
      status: "ok",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }
  if (resolved.status !== "ok") {
    return {
      status: "error",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }

  const { supabase, profileId } = resolved.context;

  const { count, error: countError } = await supabase
    .from("likes")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", profileId)
    .eq("value", 1);

  if (countError) {
    console.error("[VEYRO] Liked videos count failed:", countError.message);
    return {
      status: "error",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }

  const totalCount = typeof count === "number" ? Math.max(0, count) : 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  if (totalCount === 0) {
    return {
      status: "ok",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
    };
  }

  const from = (currentPage - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error } = await supabase
    .from("likes")
    .select(`video_id, created_at, videos(profile_id, ${PUBLIC_VIDEO_FEED_SELECT})`)
    .eq("profile_id", profileId)
    .eq("value", 1)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    console.error("[VEYRO] Liked videos list failed:", error.message);
    return {
      status: "error",
      items: [],
      page: currentPage,
      pageSize,
      totalCount,
      totalPages,
      hasMore: false,
    };
  }

  const envelopes = (data ?? []) as JoinedVideoEnvelope[];
  const eligible: Array<{
    likedAt: string;
    row: PublicVideoRow;
  }> = [];

  for (const env of envelopes) {
    const vid = unwrapJoinedVideo(env.videos);
    if (!vid) continue;
    if (
      !canWatchVideo(
        {
          profile_id: vid.profile_id ?? "",
          status: vid.status,
          visibility: vid.visibility,
        },
        profileId,
      )
    ) {
      continue;
    }
    eligible.push({ likedAt: env.created_at, row: vid });
  }

  const hydrated = await hydrateFeedRows(eligible.map((item) => item.row));
  const items: LikedVideoItem[] = hydrated.map((video, index) => ({
    ...video,
    liked_at: eligible[index]?.likedAt ?? "",
  }));

  return {
    status: "ok",
    items,
    page: currentPage,
    pageSize,
    totalCount,
    totalPages,
    hasMore: currentPage < totalPages,
  };
}

/**
 * Record signed-in watch progress via SECURITY DEFINER record_watch_progress RPC.
 * Returns `paused` without writing when profiles.watch_history_paused is true.
 */
export async function recordWatchProgress(
  videoId: string,
  rawProgressSeconds: number,
  rawDurationSeconds?: number | null,
): Promise<RecordWatchProgressResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Video not found." };
  }

  if (!Number.isFinite(rawProgressSeconds) || rawProgressSeconds < 0) {
    return { status: "invalid", message: "Invalid playback position." };
  }

  const progressSeconds = Math.min(
    MAX_PROGRESS_SECONDS,
    Math.max(0, Math.floor(rawProgressSeconds)),
  );
  const durationSeconds =
    typeof rawDurationSeconds === "number" &&
    Number.isFinite(rawDurationSeconds) &&
    rawDurationSeconds > 0
      ? Math.min(MAX_PROGRESS_SECONDS, Math.floor(rawDurationSeconds))
      : null;

  const { userId } = await auth();
  if (!userId) {
    return {
      status: "unauthenticated",
      message: "Sign in to sync watch history.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("record_watch_progress", {
      p_video_id: normalizedId,
      p_progress: progressSeconds,
      p_duration: durationSeconds,
    });

    if (error) {
      if (error.code === "42501") {
        return {
          status: "no_profile",
          message: "Finish setting up your profile first.",
        };
      }
      if (error.code === "P0002") {
        return { status: "not_found", message: "Video not found." };
      }
      console.error(
        "[VEYRO] record_watch_progress RPC failed:",
        error.message,
      );
      return {
        status: "error",
        message: "Could not record watch progress right now.",
      };
    }

    const row = Array.isArray(data)
      ? (data[0] as { status?: unknown; progress_seconds?: unknown } | undefined)
      : (data as { status?: unknown; progress_seconds?: unknown } | null);

    const status =
      row?.status === "paused"
        ? "paused"
        : row?.status === "completed"
          ? "completed"
          : "recorded";

    if (status !== "paused") {
      revalidatePath("/history");
    }

    return {
      status,
      progressSeconds:
        typeof row?.progress_seconds === "number" &&
        Number.isFinite(row.progress_seconds)
          ? Math.max(0, Math.floor(row.progress_seconds))
          : 0,
    };
  } catch (error) {
    console.error("[VEYRO] recordWatchProgress failed:", error);
    return {
      status: "error",
      message: "Could not record watch progress right now.",
    };
  }
}

/**
 * List the signed-in viewer's watch history, newest watched first, paged 20.
 */
export async function getWatchHistory(options?: {
  page?: number;
  pageSize?: number;
}): Promise<PagedLibraryResult<HistoryVideoItem>> {
  const pageSize = Math.max(
    1,
    Math.min(DEFAULT_PAGE_SIZE, Math.floor(options?.pageSize ?? DEFAULT_PAGE_SIZE)),
  );
  const requestedPage = Math.max(1, Math.floor(options?.page ?? 1));

  const resolved = await resolveProfileContext();
  if (resolved.status === "unauthenticated") {
    return {
      status: "unauthenticated",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
      watchHistoryPaused: false,
    };
  }
  if (resolved.status === "no_profile") {
    return {
      status: "ok",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
      watchHistoryPaused: false,
    };
  }
  if (resolved.status !== "ok") {
    return {
      status: "error",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
      watchHistoryPaused: false,
    };
  }

  const { supabase, profileId, watchHistoryPaused } = resolved.context;

  const { count, error: countError } = await supabase
    .from("watch_history")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", profileId);

  if (countError) {
    console.error("[VEYRO] Watch history count failed:", countError.message);
    return {
      status: "error",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
      watchHistoryPaused,
    };
  }

  const totalCount = typeof count === "number" ? Math.max(0, count) : 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);

  if (totalCount === 0) {
    return {
      status: "ok",
      items: [],
      page: 1,
      pageSize,
      totalCount: 0,
      totalPages: 1,
      hasMore: false,
      watchHistoryPaused,
    };
  }

  const from = (currentPage - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data, error } = await supabase
    .from("watch_history")
    .select(
      `video_id, progress_seconds, last_watched_at, created_at, videos(profile_id, ${PUBLIC_VIDEO_FEED_SELECT})`,
    )
    .eq("profile_id", profileId)
    .order("last_watched_at", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, to);

  if (error) {
    console.error("[VEYRO] Watch history list failed:", error.message);
    return {
      status: "error",
      items: [],
      page: currentPage,
      pageSize,
      totalCount,
      totalPages,
      hasMore: false,
      watchHistoryPaused,
    };
  }

  const envelopes = (data ?? []) as JoinedHistoryEnvelope[];
  const eligible: Array<{
    progressSeconds: number;
    lastWatchedAt: string;
    row: PublicVideoRow;
  }> = [];

  for (const env of envelopes) {
    const vid = unwrapJoinedVideo(env.videos);
    if (!vid) continue;
    if (
      !canWatchVideo(
        {
          profile_id: vid.profile_id ?? "",
          status: vid.status,
          visibility: vid.visibility,
        },
        profileId,
      )
    ) {
      continue;
    }
    eligible.push({
      progressSeconds:
        typeof env.progress_seconds === "number" &&
        Number.isFinite(env.progress_seconds)
          ? Math.max(0, Math.floor(env.progress_seconds))
          : 0,
      lastWatchedAt: env.last_watched_at,
      row: vid,
    });
  }

  const hydrated = await hydrateFeedRows(eligible.map((item) => item.row));
  const items: HistoryVideoItem[] = hydrated.map((video, index) => ({
    ...video,
    progress_seconds: eligible[index]?.progressSeconds ?? 0,
    last_watched_at: eligible[index]?.lastWatchedAt ?? "",
  }));

  return {
    status: "ok",
    items,
    page: currentPage,
    pageSize,
    totalCount,
    totalPages,
    hasMore: currentPage < totalPages,
    watchHistoryPaused,
  };
}

/**
 * Remove a single video entry from the signed-in viewer's watch history.
 */
export async function removeWatchHistoryItem(
  videoId: string,
): Promise<MutateHistoryResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "invalid", message: "Video not found." };
  }

  const resolved = await resolveProfileContext();
  if (resolved.status !== "ok") {
    return { status: resolved.status, message: resolved.message };
  }

  const { supabase, profileId } = resolved.context;

  const { error } = await supabase
    .from("watch_history")
    .delete()
    .eq("profile_id", profileId)
    .eq("video_id", normalizedId);

  if (error) {
    console.error("[VEYRO] Watch history delete failed:", error.message);
    return {
      status: "error",
      message: "Could not remove history entry right now.",
    };
  }

  revalidatePath("/history");
  return { status: "ok" };
}

/**
 * Clear every watch history row owned by the signed-in viewer.
 */
export async function clearAllWatchHistory(): Promise<MutateHistoryResult> {
  const resolved = await resolveProfileContext();
  if (resolved.status !== "ok") {
    return { status: resolved.status, message: resolved.message };
  }

  const { supabase, profileId } = resolved.context;

  const { error } = await supabase
    .from("watch_history")
    .delete()
    .eq("profile_id", profileId);

  if (error) {
    console.error("[VEYRO] Clear watch history failed:", error.message);
    return {
      status: "error",
      message: "Could not clear watch history right now.",
    };
  }

  revalidatePath("/history");
  return { status: "ok" };
}

/**
 * Update the signed-in user's watch_history_paused preference through
 * existing profiles_update_own RLS policy.
 */
export async function setWatchHistoryPaused(
  paused: boolean,
): Promise<MutateHistoryResult> {
  if (typeof paused !== "boolean") {
    return { status: "invalid", message: "Invalid pause value." };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Sign in to continue." };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({ watch_history_paused: paused })
      .eq("clerk_user_id", userId)
      .select("id, watch_history_paused")
      .maybeSingle();

    if (error) {
      console.error("[VEYRO] Update watch_history_paused failed:", error.message);
      return {
        status: "error",
        message: "Could not update watch history setting.",
      };
    }

    if (!data) {
      return {
        status: "no_profile",
        message: "Finish setting up your profile first.",
      };
    }

    revalidatePath("/history");
    return {
      status: "ok",
      paused: Boolean((data as { watch_history_paused?: boolean }).watch_history_paused),
    };
  } catch (error) {
    console.error("[VEYRO] setWatchHistoryPaused error:", error);
    return {
      status: "error",
      message: "Could not update watch history setting.",
    };
  }
}
