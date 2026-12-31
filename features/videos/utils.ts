import { resolveChannelAvatar } from "@/features/channels/image-url";
import { normalizeAreaInput } from "@/config/hubli-dharwad";
import { getRegionBySlug, normalizeRegionInput } from "@/config/regions";
import type {
  FeedChannel,
  FeedVideo,
  PublicVideoRow,
  UpdateVideoDetailsInput,
  VideoAudience,
  VideoSortOption,
  VideoStatus,
  VideoStatusBadgeMeta,
  VideoVisibility,
} from "./types";

export const CREATOR_STORAGE_CAP_BYTES = 2 * 1024 * 1024 * 1024;
const MAX_VIDEO_TITLE_LENGTH = 100;
const MAX_VIDEO_DESCRIPTION_LENGTH = 5000;
const MAX_VIDEO_CATEGORY_LENGTH = 100;
const MAX_VIDEO_LANGUAGE_LENGTH = 50;
const MAX_VIDEO_TAGS = 30;
const MAX_VIDEO_TAG_LENGTH = 50;

const VALID_AUDIENCES: ReadonlySet<VideoAudience> = new Set([
  "made_for_kids",
  "not_made_for_kids",
]);

const VALID_VISIBILITIES: ReadonlySet<VideoVisibility> = new Set([
  "private",
  "unlisted",
  "public",
]);

function resolveChannelsField(
  channels: FeedChannel | FeedChannel[] | null | undefined,
): FeedChannel | FeedChannel[] | null {
  if (!channels) return null;
  if (Array.isArray(channels)) {
    return channels.map((ch) => resolveChannelAvatar(ch));
  }
  return resolveChannelAvatar(channels);
}

/** Convert a Supabase public feed row into a normalized FeedVideo item. */
export function toFeedVideo(row: PublicVideoRow): FeedVideo {
  return {
    id: row.id,
    channel_id: row.channel_id ?? null,
    title: row.title,
    status: row.status,
    visibility: row.visibility,
    description: row.description ?? null,
    category: row.category ?? null,
    language: row.language ?? null,
    region: row.region ?? null,
    tags: row.tags ?? null,
    thumbnail_url: row.thumbnail_url ?? null,
    duration_seconds:
      typeof row.duration_seconds === "number" &&
      Number.isFinite(row.duration_seconds) &&
      row.duration_seconds > 0
        ? Math.floor(row.duration_seconds)
        : null,
    is_short: Boolean(row.is_short),
    width:
      typeof row.width === "number" && Number.isFinite(row.width) && row.width > 0
        ? Math.floor(row.width)
        : null,
    height:
      typeof row.height === "number" &&
      Number.isFinite(row.height) &&
      row.height > 0
        ? Math.floor(row.height)
        : null,
    created_at: row.created_at ?? "",
    view_count: row.view_count ?? null,
    like_count: row.like_count ?? null,
    channels: resolveChannelsField(row.channels),
  };
}

/** Extract the single channel object from either a single relation or array. */
export function getVideoChannel(video: FeedVideo): FeedChannel | null {
  if (Array.isArray(video.channels)) {
    return video.channels[0] ?? null;
  }

  return video.channels;
}

function formatScaledUnit(value: number, divisor: number, suffix: string): string {
  const scaled = (value / divisor).toFixed(1);
  return `${scaled.endsWith(".0") ? scaled.slice(0, -2) : scaled}${suffix}`;
}

/**
 * Format engagement counters using deterministic Indian compact notation
 * (`K`, `L` for Lakhs, `Cr` for Crores) so SSR and client outputs always match.
 */
export function formatCompactCount(value: number | null | undefined): string {
  const safe =
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.floor(value))
      : 0;

  if (safe >= 10_000_000) return formatScaledUnit(safe, 10_000_000, "Cr");
  if (safe >= 100_000) return formatScaledUnit(safe, 100_000, "L");
  if (safe >= 1_000) return formatScaledUnit(safe, 1_000, "K");

  return `${safe}`;
}

/** Format view count into compact Indian notation (e.g. 1.2K views, 3.4L views). */
export function formatViews(value: number | null | undefined): string {
  const safe =
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.floor(value))
      : 0;
  return `${formatCompactCount(safe)} ${safe === 1 ? "view" : "views"}`;
}

/** Format like count into compact Indian notation (e.g. 1.2K likes, 3.4L likes). */
export function formatLikes(value: number | null | undefined): string {
  const safe =
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.floor(value))
      : 0;
  return `${formatCompactCount(safe)} ${safe === 1 ? "like" : "likes"}`;
}

/** Format private creator-only dislike count into compact Indian notation. */
export function formatDislikes(value: number | null | undefined): string {
  const safe =
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.floor(value))
      : 0;
  return `${formatCompactCount(safe)} ${safe === 1 ? "dislike" : "dislikes"}`;
}

/** Format subscriber count into compact Indian notation (e.g. 1.2K subscribers, 3.4L subscribers). */
export function formatSubscribers(value: number | null | undefined): string {
  const safe =
    typeof value === "number" && Number.isFinite(value)
      ? Math.max(0, Math.floor(value))
      : 0;
  return `${formatCompactCount(safe)} ${safe === 1 ? "subscriber" : "subscribers"}`;
}

const UTC_MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/**
 * Format an ISO timestamp into a deterministic, locale-independent UTC date
 * (e.g. "12 Dec 2026") for SSR and prerendered shells.
 */
export function formatFixedUtcDate(value: string | null | undefined): string {
  if (!value) return "";

  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";

  const day = date.getUTCDate();
  const month = UTC_MONTH_SHORT[date.getUTCMonth()];
  const year = date.getUTCFullYear();
  return `${day} ${month} ${year}`;
}

/** Format duration seconds into a card badge label (e.g. 0:45, 1:05:02) or null when absent. */
export function formatDurationBadge(
  seconds: number | null | undefined,
): string | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) {
    return null;
  }

  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  return `${minutes}:${String(secs).padStart(2, "0")}`;
}

/** Format an ISO timestamp as a relative time string (e.g. 3h ago). */
export function timeAgo(
  value: string | null | undefined,
  nowMs: number,
): string {
  if (!value) return "";

  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp) || !Number.isFinite(nowMs)) return "";

  const minutes = Math.max(0, Math.floor((nowMs - timestamp) / 60_000));
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  return formatFixedUtcDate(value);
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

  const localAliases: Record<string, string[]> = {
    "local news": ["local news", "news", "local events"],
    "food & street eats": ["food & street eats", "food", "street food"],
    "agri & rural": ["agri & rural", "agritech", "agriculture", "farming", "rural"],
    "startups & tech": ["startups & tech", "tech", "technology", "startup", "d2c startups"],
    "culture & music": ["culture & music", "music", "culture", "cultural"],
  };

  const normalized = category.toLowerCase();
  const terms = localAliases[normalized] ?? [normalized];
  return terms.some(
    (term) => categoryText.includes(term) || tagsText.includes(term),
  );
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

function getCreatedAtMs(value: string | null | undefined): number {
  if (!value) return 0;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeHandle(value: string | null | undefined): string | null {
  const trimmed = value?.trim().replace(/^@+/, "").toLowerCase();
  return trimmed || null;
}

function normalizeTextToken(value: string | null | undefined): string | null {
  const trimmed = value?.trim().toLowerCase();
  return trimmed || null;
}

/**
 * Order "Up next" candidates by:
 * 1) same channel, 2) same region, 3) same category, 4) newest.
 * Excludes the current video, Shorts, private/unlisted, and non-ready items.
 * Capped at 20 items max.
 */
export function orderUpNextVideos(
  candidates: FeedVideo[],
  currentVideo: {
    id: string;
    channels?: FeedChannel | FeedChannel[] | null;
    region?: string | null;
    category?: string | null;
  },
  limit = 20,
): FeedVideo[] {
  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));
  const currentHandle = normalizeHandle(
    getVideoChannel({ channels: currentVideo.channels ?? null } as FeedVideo)
      ?.handle,
  );
  const currentRegion = normalizeTextToken(currentVideo.region);
  const currentCategory = normalizeTextToken(currentVideo.category);

  const eligible = candidates.filter((item) => {
    if (item.id === currentVideo.id) return false;
    if (item.is_short) return false;
    if (item.visibility && item.visibility !== "public") return false;
    if (item.status && item.status !== "ready") return false;
    return true;
  });

  const getTier = (item: FeedVideo): number => {
    const itemHandle = normalizeHandle(getVideoChannel(item)?.handle);
    if (currentHandle && itemHandle && itemHandle === currentHandle) return 0;

    const itemRegion = normalizeTextToken(item.region);
    if (currentRegion && itemRegion && itemRegion === currentRegion) return 1;

    const itemCategory = normalizeTextToken(item.category);
    if (currentCategory && itemCategory && itemCategory === currentCategory) {
      return 2;
    }

    return 3;
  };

  return [...eligible]
    .sort((a, b) => {
      const tierDiff = getTier(a) - getTier(b);
      if (tierDiff !== 0) return tierDiff;
      return getCreatedAtMs(b.created_at) - getCreatedAtMs(a.created_at);
    })
    .slice(0, safeLimit);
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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate creator-editable video metadata using the same bounds enforced on
 * upload initialization. Ignores or blocks server-managed fields.
 */
export function validateVideoMetadataInput(
  raw: unknown,
):
  | { ok: true; data: UpdateVideoDetailsInput }
  | { ok: false; message: string } {
  if (!isPlainRecord(raw)) {
    return { ok: false, message: "Invalid request payload." };
  }

  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  if (title.length < 1 || title.length > MAX_VIDEO_TITLE_LENGTH) {
    return {
      ok: false,
      message: `Title must be between 1 and ${MAX_VIDEO_TITLE_LENGTH} characters.`,
    };
  }

  const descriptionRaw =
    typeof raw.description === "string"
      ? raw.description.trim()
      : raw.description === null || raw.description === undefined
        ? ""
        : null;
  if (descriptionRaw === null || descriptionRaw.length > MAX_VIDEO_DESCRIPTION_LENGTH) {
    return {
      ok: false,
      message: `Description must be ${MAX_VIDEO_DESCRIPTION_LENGTH} characters or less.`,
    };
  }

  const category = typeof raw.category === "string" ? raw.category.trim() : "";
  if (category.length < 1 || category.length > MAX_VIDEO_CATEGORY_LENGTH) {
    return {
      ok: false,
      message: `Category must be between 1 and ${MAX_VIDEO_CATEGORY_LENGTH} characters.`,
    };
  }

  const language = typeof raw.language === "string" ? raw.language.trim() : "";
  if (language.length < 1 || language.length > MAX_VIDEO_LANGUAGE_LENGTH) {
    return {
      ok: false,
      message: `Language must be between 1 and ${MAX_VIDEO_LANGUAGE_LENGTH} characters.`,
    };
  }

  const audience =
    typeof raw.audience === "string" &&
    VALID_AUDIENCES.has(raw.audience as VideoAudience)
      ? (raw.audience as VideoAudience)
      : null;
  if (!audience) {
    return { ok: false, message: "Please select a valid audience setting." };
  }

  const visibility =
    typeof raw.visibility === "string" &&
    VALID_VISIBILITIES.has(raw.visibility as VideoVisibility)
      ? (raw.visibility as VideoVisibility)
      : null;
  if (!visibility) {
    return { ok: false, message: "Please select a valid visibility setting." };
  }

  if (raw.tags !== undefined && raw.tags !== null && !Array.isArray(raw.tags)) {
    return { ok: false, message: "Tags must be a list of strings." };
  }

  const rawTags = Array.isArray(raw.tags) ? raw.tags : [];
  const tags: string[] = [];
  const seenTags = new Set<string>();

  for (const item of rawTags) {
    if (typeof item !== "string") {
      return { ok: false, message: "Each tag must be text." };
    }
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (trimmed.length > MAX_VIDEO_TAG_LENGTH) {
      return {
        ok: false,
        message: `Each tag must be ${MAX_VIDEO_TAG_LENGTH} characters or less.`,
      };
    }
    const dedupeKey = trimmed.toLowerCase();
    if (!seenTags.has(dedupeKey)) {
      seenTags.add(dedupeKey);
      tags.push(trimmed);
    }
    if (tags.length > MAX_VIDEO_TAGS) {
      return {
        ok: false,
        message: `You can add up to ${MAX_VIDEO_TAGS} tags.`,
      };
    }
  }

  if (
    raw.comments_enabled !== undefined &&
    typeof raw.comments_enabled !== "boolean"
  ) {
    return {
      ok: false,
      message: "Invalid comments setting.",
    };
  }

  const comments_enabled =
    typeof raw.comments_enabled === "boolean" ? raw.comments_enabled : true;

  const regionResult = normalizeRegionInput(raw.region);
  if (!regionResult.ok) {
    return {
      ok: false,
      message: regionResult.message,
    };
  }

  let area: string | null | undefined;
  if (raw.area !== undefined) {
    const areaResult = normalizeAreaInput(raw.area);
    if (!areaResult.ok) {
      return {
        ok: false,
        message: areaResult.message,
      };
    }
    area = areaResult.area;
  }

  const data: UpdateVideoDetailsInput = {
    title,
    description: descriptionRaw,
    category,
    language,
    tags,
    audience,
    visibility,
    comments_enabled,
    region: regionResult.region,
  };
  if (area !== undefined) {
    data.area = area;
  }

  return {
    ok: true,
    data,
  };
}

const STATUS_BADGE_META: Record<VideoStatus, VideoStatusBadgeMeta> = {
  draft: {
    status: "draft",
    label: "Draft",
    description: "Upload started or awaiting file completion.",
    tone: "muted",
  },
  uploaded: {
    status: "uploaded",
    label: "Uploaded",
    description: "File received; awaiting final verification.",
    tone: "info",
  },
  processing: {
    status: "processing",
    label: "Processing",
    description: "Finalizing video details.",
    tone: "warning",
  },
  ready: {
    status: "ready",
    label: "Ready",
    description: "Published according to its visibility setting.",
    tone: "success",
  },
  failed: {
    status: "failed",
    label: "Failed",
    description: "Upload could not be completed. Delete this draft to free space.",
    tone: "danger",
  },
};

export function getVideoStatusBadgeMeta(
  status: VideoStatus | string,
): VideoStatusBadgeMeta {
  if (status in STATUS_BADGE_META) {
    return STATUS_BADGE_META[status as VideoStatus];
  }
  return {
    status: "draft",
    label: "Draft",
    description: "Upload status pending.",
    tone: "muted",
  };
}

/**
 * Convert raw processing_error values into safe, creator-facing explanations
 * without exposing stack traces, SQL errors, paths, or bucket internals.
 */
export function formatCreatorProcessingError(
  rawError: string | null | undefined,
): string {
  const normalized = rawError?.trim();
  if (!normalized) {
    return "The upload did not complete. Delete this draft to free space and upload your MP4 again.";
  }

  const lower = normalized.toLowerCase();

  if (lower.includes("100 mb") || lower.includes("size") || lower.includes("quota")) {
    return "The video file exceeded the 100 MB upload limit or your 2 GB storage cap.";
  }

  if (lower.includes("mime") || lower.includes("mp4") || lower.includes("content-type")) {
    return "The uploaded file did not pass the MP4 (H.264) format check.";
  }

  if (lower.includes("abort") || lower.includes("cancel")) {
    return "This upload was cancelled before it finished.";
  }

  if (lower.includes("stale") || lower.includes("expired") || lower.includes("24")) {
    return "The upload session expired after 24 hours without completion.";
  }

  const leaksInternals =
    /(pgrst|postgres|sql|select |update |insert |delete |http:\/\/|https:\/\/|e:\\|\/var\/|nosuch|s3|b2_|error:|stack|\{|\})/i.test(
      normalized,
    );

  if (leaksInternals || normalized.length > 180) {
    return "File verification failed in storage. Please delete this draft and re-upload an MP4 under 100 MB.";
  }

  return normalized;
}

/** Format byte counts cleanly for Studio storage quota indicators. */
export function formatStorageBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "0 MB";
  }
  const mb = bytes / (1024 * 1024);
  if (mb < 1024) {
    return `${mb >= 100 ? Math.round(mb) : mb.toFixed(1)} MB`;
  }
  const gb = bytes / (1024 * 1024 * 1024);
  return `${gb.toFixed(2)} GB`;
}

/**
 * Check whether a video is eligible for standard public Home feed sections
 * (ready, public visibility, and never a vertical Short).
 */
export function isPublicHomeVideo(video: FeedVideo): boolean {
  return (
    video.status === "ready" &&
    video.visibility === "public" &&
    !video.is_short
  );
}

/** Filter a feed list down to eligible non-Short public ready Home videos. */
export function filterPublicHomeVideos(videos: readonly FeedVideo[]): FeedVideo[] {
  return videos.filter((video) => isPublicHomeVideo(video));
}

export interface BuildForYouFeedInput {
  subscribedVideos?: readonly FeedVideo[];
  regionalVideos?: readonly FeedVideo[];
  fallbackVideos?: readonly FeedVideo[];
  subscribedChannelIds?: readonly string[];
  preferredRegion?: string | null;
  preferredLanguage?: string | null;
  limit?: number;
}

/**
 * Deterministic v1 "For You" ranking for Home:
 * 1) Recent videos from channels the viewer subscribes to (newest first),
 * 2) Videos matching viewer's district AND language (newest first),
 * 3) Videos matching viewer's district OR language (newest first),
 * 4) Remaining public ready non-Short videos (newest first).
 * Deduplicated by ID and capped at 20 items max.
 */
export function buildForYouFeed(input: BuildForYouFeedInput): FeedVideo[] {
  const safeLimit = Math.max(1, Math.min(20, Math.floor(input.limit ?? 20)));
  const subChannelSet = new Set(
    (input.subscribedChannelIds ?? [])
      .map((id) => id.trim())
      .filter(Boolean),
  );
  const preferredRegion = getRegionBySlug(input.preferredRegion)?.slug ?? null;
  const preferredLanguage = normalizeTextToken(input.preferredLanguage);

  const byId = new Map<string, FeedVideo>();
  const subscribedBucketIds = new Set<string>();

  for (const item of input.subscribedVideos ?? []) {
    if (!isPublicHomeVideo(item)) continue;
    byId.set(item.id, item);
    subscribedBucketIds.add(item.id);
  }

  for (const item of [
    ...(input.regionalVideos ?? []),
    ...(input.fallbackVideos ?? []),
  ]) {
    if (!isPublicHomeVideo(item)) continue;
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
    if (item.channel_id && subChannelSet.has(item.channel_id)) {
      subscribedBucketIds.add(item.id);
    }
  }

  const getRank = (item: FeedVideo): number => {
    if (subscribedBucketIds.has(item.id)) return 0;

    const itemRegion = getRegionBySlug(item.region)?.slug ?? null;
    const itemLanguage = normalizeTextToken(item.language);
    const matchesRegion = Boolean(
      preferredRegion && itemRegion && itemRegion === preferredRegion,
    );
    const matchesLanguage = Boolean(
      preferredLanguage && itemLanguage && itemLanguage === preferredLanguage,
    );

    if (matchesRegion && matchesLanguage) return 1;
    if (matchesRegion || matchesLanguage) return 2;
    return 3;
  };

  return Array.from(byId.values())
    .sort((a, b) => {
      const rankDiff = getRank(a) - getRank(b);
      if (rankDiff !== 0) return rankDiff;
      return getCreatedAtMs(b.created_at) - getCreatedAtMs(a.created_at);
    })
    .slice(0, safeLimit);
}

/**
 * Select the most viewed public non-Short videos from a chosen district within
 * the trailing time cutoff (e.g., 30 days). Never invents placeholder rows.
 */
export function selectTrendingInDistrictVideos(
  videos: readonly FeedVideo[],
  regionSlug: string | null | undefined,
  sinceMs: number,
  limit = 12,
): FeedVideo[] {
  const normalizedRegion = getRegionBySlug(regionSlug)?.slug ?? null;
  if (!normalizedRegion || !Number.isFinite(sinceMs)) {
    return [];
  }

  const safeLimit = Math.max(1, Math.min(20, Math.floor(limit)));

  return videos
    .filter((video) => {
      if (!isPublicHomeVideo(video)) return false;
      if ((getRegionBySlug(video.region)?.slug ?? null) !== normalizedRegion) {
        return false;
      }
      return getCreatedAtMs(video.created_at) >= sinceMs;
    })
    .sort((a, b) => {
      const viewDiff = (b.view_count ?? 0) - (a.view_count ?? 0);
      if (viewDiff !== 0) return viewDiff;
      return getCreatedAtMs(b.created_at) - getCreatedAtMs(a.created_at);
    })
    .slice(0, safeLimit);
}

/**
 * Resolve the "Trending in {district}" feed with an explicit, honest fallback
 * to older top-viewed videos from that same district when the 30-day window
 * has zero uploads.
 */
export function resolveTrendingInDistrictResult(input: {
  recentTrending: readonly FeedVideo[];
  allTimeDistrictFallback?: readonly FeedVideo[];
  regionSlug: string | null | undefined;
  limit?: number;
}): { videos: FeedVideo[]; usedFallback: boolean } {
  const normalizedRegion = getRegionBySlug(input.regionSlug)?.slug ?? null;
  if (!normalizedRegion) {
    return { videos: [], usedFallback: false };
  }

  const safeLimit = Math.max(1, Math.min(20, Math.floor(input.limit ?? 12)));
  const recent = input.recentTrending
    .filter(
      (video) =>
        isPublicHomeVideo(video) &&
        (getRegionBySlug(video.region)?.slug ?? null) === normalizedRegion,
    )
    .slice(0, safeLimit);

  if (recent.length > 0) {
    return { videos: recent, usedFallback: false };
  }

  const fallback = (input.allTimeDistrictFallback ?? [])
    .filter(
      (video) =>
        isPublicHomeVideo(video) &&
        (getRegionBySlug(video.region)?.slug ?? null) === normalizedRegion,
    )
    .sort((a, b) => {
      const viewDiff = (b.view_count ?? 0) - (a.view_count ?? 0);
      if (viewDiff !== 0) return viewDiff;
      return getCreatedAtMs(b.created_at) - getCreatedAtMs(a.created_at);
    })
    .slice(0, safeLimit);

  return {
    videos: fallback,
    usedFallback: fallback.length > 0,
  };
}
