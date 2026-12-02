import type { FeedChannel, FeedVideo, PublicVideoRow, VideoSortOption } from "./types";

/** Convert a Supabase public feed row into a normalized FeedVideo item. */
export function toFeedVideo(row: PublicVideoRow): FeedVideo {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    visibility: row.visibility,
    description: row.description ?? null,
    category: row.category ?? null,
    language: row.language ?? null,
    tags: row.tags ?? null,
    thumbnail_url: row.thumbnail_url ?? null,
    created_at: row.created_at ?? "",
    view_count: row.view_count ?? null,
    channels: row.channels ?? null,
  };
}

/** Extract the single channel object from either a single relation or array. */
export function getVideoChannel(video: FeedVideo): FeedChannel | null {
  if (Array.isArray(video.channels)) {
    return video.channels[0] ?? null;
  }

  return video.channels;
}

/** Format view count into compact human-readable label (e.g. 1.2K views). */
export function formatViews(value: number | null | undefined): string {
  const views = Math.max(0, value ?? 0);

  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K views`;

  return `${views} views`;
}

/** Format an ISO timestamp as a relative time string (e.g. 3h ago). */
export function timeAgo(value: string | null | undefined, nowMs = Date.now()): string {
  if (!value) return "";

  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "";

  const minutes = Math.max(0, Math.floor((nowMs - timestamp) / 60_000));
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Check whether a video matches a selected discovery category chip. */
export function matchesCategory(video: FeedVideo, category: string): boolean {
  if (category === "All") return true;

  const categoryText = (video.category ?? "").toLowerCase();
  const languageText = (video.language ?? "").toLowerCase();
  const tagsText = (video.tags ?? []).join(" ").toLowerCase();

  if (category === "Kannada Hub") {
    return (
      languageText.includes("kannada") ||
      categoryText.includes("kannada") ||
      tagsText.includes("kannada")
    );
  }

  if (category === "Hindi") {
    return (
      languageText.includes("hindi") ||
      categoryText.includes("hindi") ||
      tagsText.includes("hindi")
    );
  }

  const term = category.toLowerCase();
  return categoryText.includes(term) || tagsText.includes(term);
}

/** Filter and sort feed videos without mutating the input array. */
export function filterAndSortVideos(
  videos: FeedVideo[],
  category: string,
  sort: VideoSortOption,
): FeedVideo[] {
  const results = videos.filter((video) => matchesCategory(video, category));

  return results.sort((a, b) => {
    if (sort === "popular") {
      return (b.view_count ?? 0) - (a.view_count ?? 0);
    }

    const timeA = a.created_at ? new Date(a.created_at).getTime() : Number.NaN;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : Number.NaN;

    if (!Number.isFinite(timeA) || !Number.isFinite(timeB)) {
      return 0;
    }

    return timeB - timeA;
  });
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Check whether a string is a valid UUID v1-v5 identifier. */
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value.trim());
}

/**
 * Enforce MVP video visibility & readiness rules:
 * - Only videos with status = 'ready' are watchable.
 * - 'public' and 'unlisted' ready videos are watchable by anyone with the URL.
 * - 'private' ready videos are watchable only by the owning creator profile.
 */
export function canWatchVideo(
  video: { status: string; visibility: string; profile_id?: string | null },
  viewerProfileId?: string | null,
): boolean {
  if (video.status !== "ready") {
    return false;
  }

  if (video.visibility === "public" || video.visibility === "unlisted") {
    return true;
  }

  if (video.visibility === "private") {
    return Boolean(
      viewerProfileId &&
        video.profile_id &&
        viewerProfileId === video.profile_id,
    );
  }

  return false;
}

/** Format an ISO timestamp as a concise calendar date (e.g. 21 Nov 2026). */
export function formatUploadDate(value: string | null | undefined): string {
  if (!value) return "";

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Normalize search input by collapsing repeated whitespace. */
export function normalizeSearchQuery(rawQuery: string): string {
  return rawQuery.trim().replace(/\s+/g, " ");
}
