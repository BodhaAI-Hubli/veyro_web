import { auth } from "@clerk/nextjs/server";
import { notifySubscribersOnPublish } from "@/features/notifications/service";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getCreatorDislikeCountsMap } from "./engagement";
import { resolvePublicThumbnailUrl } from "./hydration";
import { deleteVideo, revalidateVideoCaches } from "./service";
import type {
  CreatorVideoItem,
  CreatorVideoRow,
  VideoStatus,
  VideoVisibility,
} from "./types";
import { CREATOR_STORAGE_CAP_BYTES, isUuid } from "./utils";

export type StudioContentType = "videos" | "shorts";
export type StudioContentSort = "newest" | "oldest" | "views" | "likes";

export const STUDIO_CONTENT_PAGE_SIZE = 20;
export const MAX_BULK_VISIBILITY_IDS = 50;
export const MAX_BULK_DELETE_IDS = 25;

const VALID_STATUSES = new Set<VideoStatus>([
  "draft",
  "uploaded",
  "processing",
  "ready",
  "failed",
]);

const VALID_VISIBILITIES = new Set<VideoVisibility>([
  "private",
  "unlisted",
  "public",
]);

export function normalizeStudioContentType(
  raw?: string | string[],
): StudioContentType {
  const val = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  return val === "shorts" ? "shorts" : "videos";
}

export function normalizeStudioStatusFilter(
  raw?: string | string[],
): VideoStatus | "all" {
  const val = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  return val && VALID_STATUSES.has(val as VideoStatus)
    ? (val as VideoStatus)
    : "all";
}

export function normalizeStudioVisibilityFilter(
  raw?: string | string[],
): VideoVisibility | "all" {
  const val = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  return val && VALID_VISIBILITIES.has(val as VideoVisibility)
    ? (val as VideoVisibility)
    : "all";
}

export function normalizeStudioSort(
  raw?: string | string[],
): StudioContentSort {
  const val = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (val === "oldest" || val === "views" || val === "likes") return val;
  return "newest";
}

function escapeIlike(value: string): string {
  return value.trim().replace(/[\\%_]/g, (c) => `\\${c}`);
}

export interface StudioContentResult {
  status: "ok" | "unauthenticated" | "no_channel" | "error";
  videos: Array<CreatorVideoItem & { is_short: boolean }>;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  usedBytes: number;
  quotaBytes: number;
}

const STUDIO_CONTENT_SELECT =
  "id, profile_id, channel_id, title, description, category, language, region, tags, audience, visibility, comments_enabled, status, processing_error, thumbnail_url, thumbnail_storage_key, file_size_bytes, view_count, like_count, comment_count, is_short, created_at, updated_at, channels!channel_id(channel_name, handle, avatar_url, avatar_storage_key)";

export async function listCreatorContent(options?: {
  type?: StudioContentType;
  statusFilter?: VideoStatus | "all";
  visibilityFilter?: VideoVisibility | "all";
  sort?: StudioContentSort;
  search?: string | null;
  page?: number;
  pageSize?: number;
}): Promise<StudioContentResult> {
  const pageSize = Math.max(
    1,
    Math.min(
      STUDIO_CONTENT_PAGE_SIZE,
      Math.floor(options?.pageSize ?? STUDIO_CONTENT_PAGE_SIZE),
    ),
  );
  const requestedPage = Math.max(1, Math.floor(options?.page ?? 1));
  const empty = (
    status: "unauthenticated" | "no_channel" | "error",
  ): StudioContentResult => ({
    status,
    videos: [],
    totalCount: 0,
    page: 1,
    pageSize,
    totalPages: 1,
    usedBytes: 0,
    quotaBytes: CREATOR_STORAGE_CAP_BYTES,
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

    const { data: channel } = await supabase
      .from("channels")
      .select("id")
      .eq("profile_id", profileId)
      .maybeSingle();

    if (!channel) return empty("no_channel");

    // Storage calculation across all non-failed videos owned by the creator.
    const { data: storageRows } = await supabase
      .from("videos")
      .select("status, file_size_bytes")
      .eq("profile_id", profileId);

    const usedBytes = (
      (storageRows ?? []) as Array<{
        status: string;
        file_size_bytes: number | null;
      }>
    ).reduce(
      (sum, row) =>
        row.status !== "failed" &&
        typeof row.file_size_bytes === "number" &&
        row.file_size_bytes > 0
          ? sum + row.file_size_bytes
          : sum,
      0,
    );

    const contentType = options?.type ?? "videos";
    const statusFilter = options?.statusFilter ?? "all";
    const visibilityFilter = options?.visibilityFilter ?? "all";
    const sort = options?.sort ?? "newest";
    const search = options?.search?.trim() ?? "";

    let countQuery = supabase
      .from("videos")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", profileId)
      .eq("is_short", contentType === "shorts");

    let listQuery = supabase
      .from("videos")
      .select(STUDIO_CONTENT_SELECT)
      .eq("profile_id", profileId)
      .eq("is_short", contentType === "shorts");

    if (statusFilter !== "all") {
      countQuery = countQuery.eq("status", statusFilter);
      listQuery = listQuery.eq("status", statusFilter);
    }
    if (visibilityFilter !== "all") {
      countQuery = countQuery.eq("visibility", visibilityFilter);
      listQuery = listQuery.eq("visibility", visibilityFilter);
    }
    if (search) {
      const pattern = `%${escapeIlike(search)}%`;
      countQuery = countQuery.ilike("title", pattern);
      listQuery = listQuery.ilike("title", pattern);
    }

    if (sort === "oldest") {
      listQuery = listQuery.order("created_at", { ascending: true });
    } else if (sort === "views") {
      listQuery = listQuery
        .order("view_count", { ascending: false })
        .order("created_at", { ascending: false });
    } else if (sort === "likes") {
      listQuery = listQuery
        .order("like_count", { ascending: false })
        .order("created_at", { ascending: false });
    } else {
      listQuery = listQuery.order("created_at", { ascending: false });
    }

    const { count, error: countError } = await countQuery;
    if (countError) {
      console.error("[VEYRO] Studio content count failed:", countError.message);
      return empty("error");
    }

    const totalCount = typeof count === "number" ? Math.max(0, count) : 0;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
    const page = Math.min(requestedPage, totalPages);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    if (totalCount === 0) {
      return {
        status: "ok",
        videos: [],
        totalCount: 0,
        page: 1,
        pageSize,
        totalPages: 1,
        usedBytes,
        quotaBytes: CREATOR_STORAGE_CAP_BYTES,
      };
    }

    const { data: rows, error: listError } = await listQuery.range(from, to);
    if (listError) {
      console.error("[VEYRO] Studio content list failed:", listError.message);
      return empty("error");
    }

    const typedRows = (rows ?? []) as Array<
      CreatorVideoRow & { is_short?: boolean | null }
    >;
    const dislikeCounts = await getCreatorDislikeCountsMap(
      supabase,
      typedRows.map((row) => row.id),
    );

    const videos = await Promise.all(
      typedRows.map(async (row) => {
        const ch = Array.isArray(row.channels) ? row.channels[0] : row.channels;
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
          file_size_bytes: Math.max(0, Number(row.file_size_bytes ?? 0) || 0),
          view_count: Math.max(0, Number(row.view_count ?? 0) || 0),
          like_count: Math.max(0, Number(row.like_count ?? 0) || 0),
          dislike_count: dislikeCounts.get(row.id) ?? 0,
          comment_count: Math.max(0, Number(row.comment_count ?? 0) || 0),
          created_at: row.created_at,
          updated_at: row.updated_at ?? null,
          channel_name: ch?.channel_name ?? null,
          channel_handle: ch?.handle ?? null,
          is_short: Boolean(row.is_short),
        };
      }),
    );

    return {
      status: "ok",
      videos,
      totalCount,
      page,
      pageSize,
      totalPages,
      usedBytes,
      quotaBytes: CREATOR_STORAGE_CAP_BYTES,
    };
  } catch (error) {
    console.error("[VEYRO] listCreatorContent failed:", error);
    return empty("error");
  }
}

export async function bulkUpdateVideoVisibility(
  rawIds: unknown,
  rawVisibility: unknown,
): Promise<
  | { status: "ok"; updatedCount: number; visibility: VideoVisibility }
  | { status: "unauthenticated" | "invalid" | "error"; message: string }
> {
  if (
    typeof rawVisibility !== "string" ||
    !VALID_VISIBILITIES.has(rawVisibility as VideoVisibility)
  ) {
    return { status: "invalid", message: "Invalid visibility setting." };
  }

  if (!Array.isArray(rawIds)) {
    return { status: "invalid", message: "videoIds must be an array." };
  }

  const cleanIds = Array.from(
    new Set(
      rawIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter((id) => isUuid(id)),
    ),
  );

  if (cleanIds.length === 0 || cleanIds.length > MAX_BULK_VISIBILITY_IDS) {
    return {
      status: "invalid",
      message: `Select between 1 and ${MAX_BULK_VISIBILITY_IDS} valid videos.`,
    };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Authentication required." };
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
      return { status: "error", message: "Creator profile not found." };
    }

    const visibility = rawVisibility as VideoVisibility;
    const { data: updatedRows, error } = await supabase
      .from("videos")
      .update({ visibility })
      .eq("profile_id", profileId)
      .in("id", cleanIds)
      .select("id, channel_id, status, channels!channel_id(handle)");

    if (error) {
      console.error("[VEYRO] Bulk visibility update failed:", error.message);
      return { status: "error", message: "Could not update video visibility." };
    }

    const rows = (updatedRows ?? []) as Array<{
      id: string;
      channel_id: string;
      status?: string | null;
      channels?: { handle?: string | null } | Array<{ handle?: string | null }> | null;
    }>;

    for (const row of rows) {
      if (visibility === "public" && row.status === "ready") {
        await notifySubscribersOnPublish(row.id, supabase);
      }
      const ch = Array.isArray(row.channels) ? row.channels[0] : row.channels;
      revalidateVideoCaches({
        videoId: row.id,
        channelId: row.channel_id,
        channelHandle: ch?.handle ?? null,
      });
    }

    return {
      status: "ok",
      updatedCount: rows.length,
      visibility,
    };
  } catch (error) {
    console.error("[VEYRO] bulkUpdateVideoVisibility threw:", error);
    return { status: "error", message: "Could not update video visibility." };
  }
}

export interface BulkDeleteItemResult {
  videoId: string;
  ok: boolean;
  error?: string;
}

/**
 * Bulk-delete up to 25 creator videos by reusing `deleteVideo(id)` (multipart
 * abort -> `delete_creator_video` RPC -> best-effort B2 object cleanup) with
 * bounded concurrency of 2, reporting per-item failures honestly.
 */
export async function bulkDeleteVideos(
  rawIds: unknown,
): Promise<
  | {
      status: "ok";
      results: BulkDeleteItemResult[];
      deletedCount: number;
      failedCount: number;
    }
  | { status: "unauthenticated" | "invalid"; message: string }
> {
  if (!Array.isArray(rawIds)) {
    return { status: "invalid", message: "videoIds must be an array." };
  }

  const cleanIds = Array.from(
    new Set(
      rawIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter((id) => isUuid(id)),
    ),
  );

  if (cleanIds.length === 0 || cleanIds.length > MAX_BULK_DELETE_IDS) {
    return {
      status: "invalid",
      message: `Select between 1 and ${MAX_BULK_DELETE_IDS} valid videos to delete.`,
    };
  }

  const { userId } = await auth();
  if (!userId) {
    return { status: "unauthenticated", message: "Authentication required." };
  }

  const results: BulkDeleteItemResult[] = [];
  const concurrency = 2;

  for (let i = 0; i < cleanIds.length; i += concurrency) {
    const batch = cleanIds.slice(i, i + concurrency);
    const settled = await Promise.all(
      batch.map(async (videoId): Promise<BulkDeleteItemResult> => {
        const res = await deleteVideo(videoId);
        if (res.status === "ok") {
          return { videoId, ok: true };
        }
        return { videoId, ok: false, error: res.message };
      }),
    );
    results.push(...settled);
  }

  const deletedCount = results.filter((r) => r.ok).length;
  const failedCount = results.length - deletedCount;

  return {
    status: "ok",
    results,
    deletedCount,
    failedCount,
  };
}
