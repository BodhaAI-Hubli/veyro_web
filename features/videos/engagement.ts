import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { publicSupabase } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { RecordVideoViewResult, ToggleVideoLikeResult } from "./types";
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
 * Record a deduplicated 24h view on a watchable ready video via SECURITY DEFINER RPC.
 * Owner self-views are excluded inside the RPC; feed caches revalidate only when
 * a new unique view actually increments the counter.
 */
export async function recordVideoView(
  videoId: string,
  viewerHash: string | null,
): Promise<RecordVideoViewResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found" };
  }

  const { userId } = await auth();

  if (!userId && (!viewerHash || !/^[0-9a-f]{64}$/.test(viewerHash))) {
    return { status: "error" };
  }

  try {
    const client = userId ? await createServerSupabaseClient() : publicSupabase;
    const { data, error } = await client.rpc("record_video_view", {
      p_video_id: normalizedId,
      p_viewer_hash: viewerHash ?? "",
    });

    if (error) {
      console.error("[VEYRO] record_video_view RPC failed:", error.message);
      return { status: "error" };
    }

    const row = Array.isArray(data)
      ? (data[0] as { counted?: boolean; view_count?: unknown } | undefined)
      : (data as { counted?: boolean; view_count?: unknown } | null);

    const counted = Boolean(row?.counted);
    if (counted) {
      revalidateTag("public-videos", { expire: 0 });
      revalidateTag(`video-${normalizedId}`, { expire: 0 });
      revalidatePath("/");
      revalidatePath(`/watch/${normalizedId}`);
      revalidatePath("/studio");
      revalidatePath("/studio/videos");
    }

    return {
      status: "ok",
      counted,
      viewCount: parseSafeCount(row?.view_count),
    };
  } catch (error) {
    console.error("[VEYRO] recordVideoView unexpected error:", error);
    return { status: "error" };
  }
}

/**
 * Toggle like state for the authenticated viewer via SECURITY DEFINER RPC.
 */
export async function toggleVideoLike(
  videoId: string,
): Promise<ToggleVideoLikeResult> {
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
    const { data, error } = await supabase.rpc("toggle_video_like", {
      p_video_id: normalizedId,
    });

    if (error) {
      if (error.code === "P0002") {
        return { status: "not_found", message: "Video not found or unavailable." };
      }
      if (error.code === "42501") {
        return { status: "unauthenticated", message: "Sign in to like videos." };
      }
      console.error("[VEYRO] toggle_video_like RPC failed:", error.message);
      return { status: "error", message: "Could not update like right now." };
    }

    const row = Array.isArray(data)
      ? (data[0] as { liked?: boolean; like_count?: unknown } | undefined)
      : (data as { liked?: boolean; like_count?: unknown } | null);

    revalidateTag(`video-${normalizedId}`, { expire: 0 });
    revalidatePath(`/watch/${normalizedId}`);
    revalidatePath("/studio");
    revalidatePath("/studio/videos");

    return {
      status: "ok",
      liked: Boolean(row?.liked),
      likeCount: parseSafeCount(row?.like_count),
    };
  } catch (error) {
    console.error("[VEYRO] toggleVideoLike unexpected error:", error);
    return { status: "error", message: "Could not update like right now." };
  }
}
