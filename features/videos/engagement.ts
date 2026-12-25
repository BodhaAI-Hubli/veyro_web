import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { publicSupabase } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type {
  LikeVideoResult,
  RecordVideoViewResult,
  SetVideoReactionResult,
  VideoReactionValue,
} from "./types";
import { isUuid } from "./utils";

function parseSafeCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, Math.floor(value));
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
  }
  return 0;
}

/**
 * Record a daily-deduplicated view via SECURITY DEFINER record_video_view RPC.
 * Uses Clerk-authenticated client when signed in (catching owner self-views via
 * current_profile_id()) and public anon client when signed out.
 */
export async function recordVideoView(
  videoId: string,
  sessionId: string,
  viewerHash: string,
): Promise<RecordVideoViewResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found" };
  }

  const cleanSession = sessionId.trim();
  if (
    cleanSession.length < 16 ||
    cleanSession.length > 128 ||
    !/^[0-9a-f]{64}$/.test(viewerHash)
  ) {
    return { status: "error" };
  }

  const { userId } = await auth();

  try {
    const client = userId ? await createServerSupabaseClient() : publicSupabase;
    const { data, error } = await client.rpc("record_video_view", {
      p_video_id: normalizedId,
      p_session_id: cleanSession,
      p_viewer_hash: viewerHash,
    });

    if (error) {
      console.error("[VEYRO] record_video_view RPC failed:", error.message);
      return { status: "error" };
    }

    const row = Array.isArray(data)
      ? (data[0] as { counted?: boolean; new_view_count?: unknown } | undefined)
      : (data as { counted?: boolean; new_view_count?: unknown } | null);

    const counted = Boolean(row?.counted);
    if (counted) {
      revalidateTag("public-videos", { expire: 0 });
      revalidateTag(`video-${normalizedId}`, { expire: 0 });
      revalidatePath("/");
      revalidatePath(`/watch/${normalizedId}`);
      revalidatePath("/subscriptions");
      revalidatePath("/studio");
      revalidatePath("/studio/videos");
    }

    return {
      status: "ok",
      counted,
      newViewCount: parseSafeCount(row?.new_view_count),
    };
  } catch (error) {
    console.error("[VEYRO] recordVideoView unexpected error:", error);
    return { status: "error" };
  }
}

async function resolveAuthenticatedLikeContext(videoId: string): Promise<
  | {
      status: "ok";
      supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>;
      profileId: string;
      video: {
        id: string;
        status: string;
        visibility: string;
        like_count: number | null;
      };
    }
  | {
      status: "unauthenticated" | "no_profile" | "not_found" | "forbidden" | "error";
      message: string;
    }
> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Video not found." };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Sign in to like videos." };
  }

  try {
    const supabase = await createServerSupabaseClient();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[VEYRO] Like profile lookup failed:", profileError.message);
      return { status: "error", message: "Could not verify your profile." };
    }

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return {
        status: "no_profile",
        message: "Finish setting up your profile to like videos.",
      };
    }

    const { data: video, error: videoError } = await supabase
      .from("videos")
      .select("id, status, visibility, like_count")
      .eq("id", normalizedId)
      .maybeSingle();

    if (videoError) {
      console.error("[VEYRO] Like target video lookup failed:", videoError.message);
      return { status: "error", message: "Could not load video." };
    }

    if (!video) {
      return { status: "not_found", message: "Video not found." };
    }

    const typedVideo = video as {
      id: string;
      status: string;
      visibility: string;
      like_count: number | null;
    };

    if (
      typedVideo.status !== "ready" ||
      (typedVideo.visibility !== "public" && typedVideo.visibility !== "unlisted")
    ) {
      return {
        status: "forbidden",
        message: "Cannot like this video.",
      };
    }

    return {
      status: "ok",
      supabase,
      profileId,
      video: typedVideo,
    };
  } catch (error) {
    console.error("[VEYRO] Like context error:", error);
    return { status: "error", message: "Could not process like request." };
  }
}

async function readUpdatedVideoLikeCount(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  videoId: string,
  fallbackCount: number | null,
): Promise<number> {
  const { data } = await supabase
    .from("videos")
    .select("like_count")
    .eq("id", videoId)
    .maybeSingle();

  const raw = (data as { like_count?: unknown } | null)?.like_count;
  return raw !== undefined ? parseSafeCount(raw) : parseSafeCount(fallbackCount);
}

/**
 * Like a ready public/unlisted video via explicit RLS-checked INSERT.
 * Unique conflict 23505 is treated as already liked (success).
 */
export async function likeVideo(videoId: string): Promise<LikeVideoResult> {
  const context = await resolveAuthenticatedLikeContext(videoId);
  if (context.status !== "ok") {
    return { status: context.status, message: context.message };
  }

  const { supabase, profileId, video } = context;

  const { error: insertError } = await supabase.from("likes").insert({
    video_id: video.id,
    profile_id: profileId,
    value: 1,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      const likeCount = await readUpdatedVideoLikeCount(
        supabase,
        video.id,
        video.like_count,
      );
      return { status: "ok", liked: true, likeCount };
    }

    if (insertError.code === "42501") {
      return { status: "forbidden", message: "Cannot like this video." };
    }

    console.error("[VEYRO] Like insert failed:", insertError.message);
    return { status: "error", message: "Could not like video right now." };
  }

  const likeCount = await readUpdatedVideoLikeCount(
    supabase,
    video.id,
    video.like_count,
  );

  revalidateTag(`video-${video.id}`, { expire: 0 });
  revalidatePath(`/watch/${video.id}`);
  revalidatePath("/studio");
  revalidatePath("/studio/videos");

  return { status: "ok", liked: true, likeCount };
}

/**
 * Remove a signed-in viewer's like via explicit RLS-checked DELETE.
 * Deleting a missing row succeeds cleanly.
 */
export async function unlikeVideo(videoId: string): Promise<LikeVideoResult> {
  const context = await resolveAuthenticatedLikeContext(videoId);
  if (context.status !== "ok") {
    return { status: context.status, message: context.message };
  }

  const { supabase, profileId, video } = context;

  const { error: deleteError } = await supabase
    .from("likes")
    .delete()
    .eq("video_id", video.id)
    .eq("profile_id", profileId);

  if (deleteError) {
    if (deleteError.code === "42501") {
      return { status: "forbidden", message: "Cannot like this video." };
    }

    console.error("[VEYRO] Like delete failed:", deleteError.message);
    return { status: "error", message: "Could not remove like right now." };
  }

  const likeCount = await readUpdatedVideoLikeCount(
    supabase,
    video.id,
    video.like_count,
  );

  revalidateTag(`video-${video.id}`, { expire: 0 });
  revalidatePath(`/watch/${video.id}`);
  revalidatePath("/studio");
  revalidatePath("/studio/videos");

  return { status: "ok", liked: false, likeCount };
}

/**
 * Set or clear a viewer's reaction (1 = like, -1 = private dislike, 0 = clear)
 * via SECURITY DEFINER set_video_reaction RPC. Never exposes dislike counts.
 */
export async function setVideoReaction(
  videoId: string,
  value: VideoReactionValue,
): Promise<SetVideoReactionResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Video not found." };
  }

  if (value !== 1 && value !== -1 && value !== 0) {
    return { status: "invalid", message: "Invalid reaction value." };
  }

  const { userId } = await auth();
  if (!userId) {
    return {
      status: "unauthenticated",
      message: "Sign in to react to videos.",
    };
  }

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase.rpc("set_video_reaction", {
      p_video_id: normalizedId,
      p_value: value,
    });

    if (error) {
      const msg = (error.message ?? "").toLowerCase();

      if (error.code === "42501") {
        if (msg.includes("profile")) {
          return {
            status: "no_profile",
            message: "Finish setting up your profile to react to videos.",
          };
        }
        return {
          status: "forbidden",
          message: "Cannot react to this video.",
        };
      }

      if (error.code === "P0002") {
        return { status: "not_found", message: "Video not found." };
      }

      if (error.code === "22023") {
        return { status: "invalid", message: "Invalid reaction value." };
      }

      console.error("[VEYRO] set_video_reaction RPC failed:", error.message);
      return {
        status: "error",
        message: "Could not update reaction right now.",
      };
    }

    const row = Array.isArray(data)
      ? (data[0] as { reaction?: unknown; like_count?: unknown } | undefined)
      : (data as { reaction?: unknown; like_count?: unknown } | null);

    const rawReaction = row?.reaction;
    const parsedReaction: VideoReactionValue =
      rawReaction === 1 ? 1 : rawReaction === -1 ? -1 : 0;

    revalidateTag(`video-${normalizedId}`, { expire: 0 });
    revalidatePath(`/watch/${normalizedId}`);
    revalidatePath("/library/liked");
    revalidatePath("/studio");
    revalidatePath("/studio/videos");

    return {
      status: "ok",
      reaction: parsedReaction,
      likeCount: parseSafeCount(row?.like_count),
    };
  } catch (error) {
    console.error("[VEYRO] setVideoReaction unexpected error:", error);
    return { status: "error", message: "Could not update reaction right now." };
  }
}

/**
 * Fetch private creator-only dislike counts for up to 100 videos owned by the caller.
 * Never exposed to non-owners or public watch APIs.
 */
export async function getCreatorDislikeCountsMap(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  videoIds: readonly string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (typeof supabase.rpc !== "function") {
    return counts;
  }

  const cleanIds = Array.from(
    new Set(videoIds.map((id) => id.trim()).filter((id) => isUuid(id))),
  ).slice(0, 100);

  if (cleanIds.length === 0) {
    return counts;
  }

  try {
    const { data, error } = await supabase.rpc(
      "get_creator_video_dislike_counts",
      { p_video_ids: cleanIds },
    );

    if (error || !Array.isArray(data)) {
      if (error) {
        console.warn(
          "[VEYRO] Creator dislike counts lookup skipped:",
          error.message,
        );
      }
      return counts;
    }

    for (const row of data as Array<{
      video_id?: unknown;
      dislike_count?: unknown;
    }>) {
      if (typeof row.video_id === "string") {
        counts.set(row.video_id, parseSafeCount(row.dislike_count));
      }
    }
  } catch (error) {
    console.warn("[VEYRO] Creator dislike counts RPC failed:", error);
  }

  return counts;
}
