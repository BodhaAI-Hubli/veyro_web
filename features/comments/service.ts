import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@clerk/nextjs/server";
import { resolveChannelImageUrl } from "@/features/channels/image-url";
import { publicSupabase } from "@/lib/supabase/public";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { canWatchVideo, isUuid } from "@/features/videos/utils";
import { checkCommentRateLimit } from "./rate-limit";
import type {
  CommentAuthor,
  CreateCommentResult,
  DeleteCommentResult,
  ListVideoCommentsResult,
  VideoComment,
} from "./types";
import {
  clampCommentPage,
  clampCommentPageSize,
  validateCommentInput,
} from "./utils";

interface CommentRow {
  id: string;
  video_id: string;
  profile_id: string;
  body: string;
  created_at: string;
}

interface ChannelAuthorRow {
  profile_id: string;
  channel_name: string | null;
  handle: string | null;
  avatar_url: string | null;
  avatar_storage_key?: string | null;
}

const FALLBACK_AUTHOR: CommentAuthor = {
  channel_name: "VEYRO Viewer",
  handle: null,
  avatar_url: null,
};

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

async function resolveAuthorMap(
  profileIds: string[],
): Promise<Map<string, CommentAuthor>> {
  const uniqueIds = [...new Set(profileIds.filter(Boolean))];
  const map = new Map<string, CommentAuthor>();

  if (uniqueIds.length === 0) return map;

  try {
    const { data, error } = await publicSupabase
      .from("channels")
      .select("profile_id, channel_name, handle, avatar_url, avatar_storage_key")
      .in("profile_id", uniqueIds);

    if (error || !data) return map;

    for (const row of data as ChannelAuthorRow[]) {
      map.set(row.profile_id, {
        channel_name: row.channel_name?.trim() || FALLBACK_AUTHOR.channel_name,
        handle: row.handle ?? null,
        avatar_url: resolveChannelImageUrl(row.avatar_storage_key, row.avatar_url),
      });
    }
  } catch {
    // Keep graceful fallback author names if channel lookup fails
  }

  return map;
}

function revalidateCommentPaths(videoId: string): void {
  revalidateTag(`video-${videoId}`, { expire: 0 });
  revalidatePath(`/watch/${videoId}`);
  revalidatePath("/studio");
  revalidatePath("/studio/videos");
}

/**
 * Load paginated top-level comments (`<= 20` per page, newest first).
 * Owners still see existing comments when comments are disabled for moderation.
 */
export async function listVideoComments(
  videoId: string,
  options?: { page?: number | string | null; pageSize?: number | string | null },
): Promise<ListVideoCommentsResult> {
  const normalizedId = videoId.trim();
  const page = clampCommentPage(options?.page);
  const pageSize = clampCommentPageSize(options?.pageSize);

  if (!isUuid(normalizedId)) {
    return {
      status: "not_found",
      comments: [],
      totalCount: 0,
      page: 1,
      pageSize,
      hasMore: false,
      commentsEnabled: true,
      isVideoOwner: false,
    };
  }

  const { userId } = await auth();
  let client = publicSupabase;
  let viewerProfileId: string | null = null;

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

  const { data: video, error: videoError } = await client
    .from("videos")
    .select("id, profile_id, status, visibility, comments_enabled, comment_count")
    .eq("id", normalizedId)
    .maybeSingle();

  if (videoError || !video) {
    return {
      status: videoError ? "error" : "not_found",
      comments: [],
      totalCount: 0,
      page: 1,
      pageSize,
      hasMore: false,
      commentsEnabled: true,
      isVideoOwner: false,
    };
  }

  const typedVideo = video as {
    id: string;
    profile_id: string;
    status: string;
    visibility: string;
    comments_enabled: boolean | null;
    comment_count: number | null;
  };

  if (!canWatchVideo(typedVideo, viewerProfileId)) {
    return {
      status: "not_found",
      comments: [],
      totalCount: 0,
      page: 1,
      pageSize,
      hasMore: false,
      commentsEnabled: true,
      isVideoOwner: false,
    };
  }

  const isVideoOwner = Boolean(
    viewerProfileId && viewerProfileId === typedVideo.profile_id,
  );
  const commentsEnabled = typedVideo.comments_enabled !== false;

  if (!commentsEnabled && !isVideoOwner) {
    return {
      status: "ok",
      comments: [],
      totalCount: 0,
      page: 1,
      pageSize,
      hasMore: false,
      commentsEnabled: false,
      isVideoOwner: false,
    };
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize; // fetch 1 extra row to detect hasMore

  const { data: rows, error: listError } = await client
    .from("comments")
    .select("id, video_id, profile_id, body, created_at")
    .eq("video_id", normalizedId)
    .is("parent_id", null)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);

  if (listError) {
    console.error("[VEYRO] Video comments query failed:", listError.message);
    return {
      status: "error",
      comments: [],
      totalCount: parseSafeCount(typedVideo.comment_count),
      page,
      pageSize,
      hasMore: false,
      commentsEnabled,
      isVideoOwner,
    };
  }

  const allRows = (rows ?? []) as CommentRow[];
  const hasMore = allRows.length > pageSize;
  const pageRows = allRows.slice(0, pageSize);

  const authorMap = await resolveAuthorMap(pageRows.map((r) => r.profile_id));

  const comments: VideoComment[] = pageRows.map((row) => {
    const isAuthor = Boolean(
      viewerProfileId && viewerProfileId === row.profile_id,
    );
    return {
      id: row.id,
      video_id: row.video_id,
      body: row.body,
      created_at: row.created_at,
      author: authorMap.get(row.profile_id) ?? FALLBACK_AUTHOR,
      isAuthor,
      canDelete: Boolean(viewerProfileId && (isAuthor || isVideoOwner)),
    };
  });

  return {
    status: "ok",
    comments,
    totalCount: parseSafeCount(typedVideo.comment_count),
    page,
    pageSize,
    hasMore,
    commentsEnabled,
    isVideoOwner,
  };
}

/**
 * Post a top-level plain-text comment under Clerk RLS (`maintain_video_comment_count` updates count).
 */
export async function createVideoComment(
  videoId: string,
  rawInput: unknown,
): Promise<CreateCommentResult> {
  const normalizedId = videoId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Video not found." };
  }

  const validation = validateCommentInput(rawInput);
  if (!validation.ok) {
    return { status: "validation_error", message: validation.message };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Sign in to comment." };
  }

  try {
    const supabase = await createServerSupabaseClient();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[VEYRO] Comment profile lookup failed:", profileError.message);
      return { status: "error", message: "Could not verify your profile." };
    }

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return {
        status: "no_profile",
        message: "Finish setting up your profile to post comments.",
      };
    }

    const rate = checkCommentRateLimit(profileId);
    if (!rate.allowed) {
      return { status: "rate_limited", message: rate.message };
    }

    const { data: video, error: videoError } = await supabase
      .from("videos")
      .select("id, profile_id, status, visibility, comments_enabled, comment_count")
      .eq("id", normalizedId)
      .maybeSingle();

    if (videoError || !video) {
      return { status: "not_found", message: "Video not found." };
    }

    const typedVideo = video as {
      id: string;
      profile_id: string;
      status: string;
      visibility: string;
      comments_enabled: boolean | null;
      comment_count: number | null;
    };

    if (
      typedVideo.status !== "ready" ||
      (typedVideo.visibility !== "public" && typedVideo.visibility !== "unlisted")
    ) {
      return {
        status: "comments_disabled",
        message: "Comments are unavailable for this video.",
      };
    }

    if (typedVideo.comments_enabled === false) {
      return {
        status: "comments_disabled",
        message: "Comments are turned off for this video.",
      };
    }

    const { data: inserted, error: insertError } = await supabase
      .from("comments")
      .insert({
        video_id: typedVideo.id,
        profile_id: profileId,
        body: validation.body,
        parent_id: null,
      })
      .select("id, video_id, profile_id, body, created_at")
      .single();

    if (insertError || !inserted) {
      if (insertError?.code === "42501") {
        return {
          status: "comments_disabled",
          message: "Comments are turned off for this video.",
        };
      }
      if (insertError?.code === "23514") {
        return {
          status: "validation_error",
          message: "Comment could not be accepted. Check length and formatting.",
        };
      }
      console.error("[VEYRO] Comment insert failed:", insertError?.message);
      return { status: "error", message: "Could not post comment right now." };
    }

    const row = inserted as CommentRow;

    const [{ data: updatedVideo }, authorMap] = await Promise.all([
      supabase
        .from("videos")
        .select("comment_count")
        .eq("id", typedVideo.id)
        .maybeSingle(),
      resolveAuthorMap([profileId]),
    ]);

    const commentCount = parseSafeCount(
      (updatedVideo as { comment_count?: unknown } | null)?.comment_count ??
        typedVideo.comment_count,
    );

    revalidateCommentPaths(typedVideo.id);

    return {
      status: "ok",
      comment: {
        id: row.id,
        video_id: row.video_id,
        body: row.body,
        created_at: row.created_at,
        author: authorMap.get(profileId) ?? FALLBACK_AUTHOR,
        isAuthor: true,
        canDelete: true,
      },
      commentCount,
    };
  } catch (error) {
    console.error("[VEYRO] createVideoComment failed:", error);
    return { status: "error", message: "Could not post comment right now." };
  }
}

/**
 * Delete a comment when caller is the comment author OR the video owner (enforced by RLS too).
 */
export async function deleteVideoComment(
  commentId: string,
): Promise<DeleteCommentResult> {
  const normalizedId = commentId.trim();
  if (!isUuid(normalizedId)) {
    return { status: "not_found", message: "Comment not found." };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Sign in to delete comments." };
  }

  try {
    const supabase = await createServerSupabaseClient();

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("[VEYRO] Delete comment profile lookup failed:", profileError.message);
      return { status: "error", message: "Could not verify your profile." };
    }

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) {
      return {
        status: "no_profile",
        message: "Finish setting up your profile first.",
      };
    }

    const { data: comment, error: commentError } = await supabase
      .from("comments")
      .select("id, video_id, profile_id")
      .eq("id", normalizedId)
      .maybeSingle();

    if (commentError || !comment) {
      return { status: "not_found", message: "Comment not found." };
    }

    const typedComment = comment as {
      id: string;
      video_id: string;
      profile_id: string;
    };

    const { data: parentVideo } = await supabase
      .from("videos")
      .select("id, profile_id, comment_count")
      .eq("id", typedComment.video_id)
      .maybeSingle();

    const videoOwnerProfileId =
      (parentVideo as { profile_id?: string } | null)?.profile_id ?? null;

    if (
      typedComment.profile_id !== profileId &&
      videoOwnerProfileId !== profileId
    ) {
      return {
        status: "forbidden",
        message: "You do not have permission to delete this comment.",
      };
    }

    const { data: deletedRows, error: deleteError } = await supabase
      .from("comments")
      .delete()
      .eq("id", normalizedId)
      .select("id");

    if (deleteError) {
      if (deleteError.code === "42501") {
        return {
          status: "forbidden",
          message: "You do not have permission to delete this comment.",
        };
      }
      console.error("[VEYRO] Comment delete failed:", deleteError.message);
      return { status: "error", message: "Could not delete comment right now." };
    }

    if (!deletedRows || deletedRows.length === 0) {
      return {
        status: "forbidden",
        message: "You do not have permission to delete this comment.",
      };
    }

    const { data: updatedVideo } = await supabase
      .from("videos")
      .select("comment_count")
      .eq("id", typedComment.video_id)
      .maybeSingle();

    const commentCount = parseSafeCount(
      (updatedVideo as { comment_count?: unknown } | null)?.comment_count,
    );

    revalidateCommentPaths(typedComment.video_id);

    return {
      status: "ok",
      commentId: typedComment.id,
      videoId: typedComment.video_id,
      commentCount,
    };
  } catch (error) {
    console.error("[VEYRO] deleteVideoComment failed:", error);
    return { status: "error", message: "Could not delete comment right now." };
  }
}

export interface CreatorStudioCommentItem {
  id: string;
  videoId: string;
  videoTitle: string;
  commentsEnabled: boolean;
  body: string;
  createdAt: string;
  author: CommentAuthor;
  isOwnComment: boolean;
}

export interface CreatorStudioVideoOption {
  id: string;
  title: string;
}

export interface ListCreatorCommentsResult {
  status: "ok" | "unauthenticated" | "no_channel" | "error";
  comments: CreatorStudioCommentItem[];
  videos: CreatorStudioVideoOption[];
  activeVideoId: string | null;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

/**
 * List comments across all videos owned by the signed-in creator (requires
 * `comments_select_video_owner` policy on live DB to include videos where
 * `comments_enabled = false`). Page size capped at 20.
 */
export async function listCreatorVideoComments(options?: {
  videoId?: string | null;
  page?: number | string | null;
  pageSize?: number | string | null;
}): Promise<ListCreatorCommentsResult> {
  const page = clampCommentPage(options?.page);
  const pageSize = clampCommentPageSize(options?.pageSize);
  const empty = (
    status: "unauthenticated" | "no_channel" | "error",
  ): ListCreatorCommentsResult => ({
    status,
    comments: [],
    videos: [],
    activeVideoId: null,
    page: 1,
    pageSize,
    hasMore: false,
  });

  const { userId } = await auth();
  if (!userId) return empty("unauthenticated");

  try {
    const supabase = await createServerSupabaseClient();
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .eq("clerk_user_id", userId)
      .maybeSingle();

    const profileId = (profile as { id?: string } | null)?.id;
    if (!profileId) return empty("no_channel");

    const { data: ownedVideos, error: videosError } = await supabase
      .from("videos")
      .select("id, title, comments_enabled")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (videosError) {
      console.error("[VEYRO] Creator videos lookup for comments failed:", videosError.message);
      return empty("error");
    }

    const typedVideos = (ownedVideos ?? []) as Array<{
      id: string;
      title: string;
      comments_enabled?: boolean | null;
    }>;

    if (typedVideos.length === 0) {
      return {
        status: "ok",
        comments: [],
        videos: [],
        activeVideoId: null,
        page: 1,
        pageSize,
        hasMore: false,
      };
    }

    const videoMap = new Map(typedVideos.map((v) => [v.id, v]));
    const requestedVideoId = options?.videoId?.trim() ?? "";
    const activeVideoId =
      isUuid(requestedVideoId) && videoMap.has(requestedVideoId)
        ? requestedVideoId
        : null;

    const targetVideoIds = activeVideoId
      ? [activeVideoId]
      : typedVideos.map((v) => v.id);

    const from = (page - 1) * pageSize;
    const to = from + pageSize;

    const { data: rows, error: listError } = await supabase
      .from("comments")
      .select("id, video_id, profile_id, body, created_at")
      .in("video_id", targetVideoIds)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to);

    if (listError) {
      console.error("[VEYRO] Creator studio comments query failed:", listError.message);
      return empty("error");
    }

    const allRows = (rows ?? []) as CommentRow[];
    const hasMore = allRows.length > pageSize;
    const pageRows = allRows.slice(0, pageSize);
    const authorMap = await resolveAuthorMap(pageRows.map((r) => r.profile_id));

    const comments: CreatorStudioCommentItem[] = pageRows.map((row) => {
      const vid = videoMap.get(row.video_id);
      return {
        id: row.id,
        videoId: row.video_id,
        videoTitle: vid?.title ?? "Video",
        commentsEnabled: vid?.comments_enabled !== false,
        body: row.body,
        createdAt: row.created_at,
        author: authorMap.get(row.profile_id) ?? FALLBACK_AUTHOR,
        isOwnComment: row.profile_id === profileId,
      };
    });

    return {
      status: "ok",
      comments,
      videos: typedVideos.map((v) => ({ id: v.id, title: v.title })),
      activeVideoId,
      page,
      pageSize,
      hasMore,
    };
  } catch (error) {
    console.error("[VEYRO] listCreatorVideoComments failed:", error);
    return empty("error");
  }
}
