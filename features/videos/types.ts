import type { Channel, ChannelSummary } from "@/features/channels/types";

export type VideoStatus = "draft" | "uploaded" | "processing" | "ready" | "failed";

export type VideoVisibility = "private" | "unlisted" | "public";

export type VideoAudience = "made_for_kids" | "not_made_for_kids";

export interface VideoRecord {
  id: string;
  profile_id: string;
  channel_id: string;
  title: string;
  description: string;
  category: string | null;
  language: string | null;
  region?: string | null;
  area?: string | null;
  tags: string[] | null;
  audience: VideoAudience;
  visibility: VideoVisibility;
  status: VideoStatus;
  storage_key: string;
  original_filename: string;
  mime_type: string;
  file_size_bytes: number;
  thumbnail_url: string | null;
  view_count: number | null;
  like_count: number | null;
  comment_count?: number | null;
  comments_enabled?: boolean;
  created_at: string;
}

/** Projection queried by the public home feed and search. */
export interface PublicVideoRow {
  id: string;
  channel_id?: string | null;
  title: string;
  status: VideoStatus | string;
  visibility: VideoVisibility | string;
  description?: string | null;
  category?: string | null;
  language?: string | null;
  region?: string | null;
  area?: string | null;
  tags?: string[] | null;
  thumbnail_url?: string | null;
  thumbnail_storage_key?: string | null;
  duration_seconds?: number | null;
  is_short?: boolean | null;
  width?: number | null;
  height?: number | null;
  created_at?: string | null;
  view_count?: number | null;
  like_count?: number | null;
  comment_count?: number | null;
  comments_enabled?: boolean | null;
  channels?: FeedChannel | FeedChannel[] | null;
}

export type FeedChannel = ChannelSummary;

export interface FeedVideo {
  id: string;
  channel_id?: string | null;
  title: string;
  status?: VideoStatus | string;
  visibility?: VideoVisibility | string;
  description: string | null;
  category: string | null;
  language: string | null;
  region?: string | null;
  area?: string | null;
  tags: string[] | null;
  thumbnail_url: string | null;
  duration_seconds?: number | null;
  is_short?: boolean;
  width?: number | null;
  height?: number | null;
  created_at: string;
  view_count: number | null;
  like_count: number | null;
  channels: FeedChannel | FeedChannel[] | null;
}

export interface VideoQueryResult {
  videos: FeedVideo[];
  loadError: boolean;
}

export interface WatchVideoRow extends PublicVideoRow {
  profile_id: string;
  channel_id: string;
  storage_key: string;
}

export type VideoReactionValue = 1 | -1 | 0;

export interface WatchVideoData extends FeedVideo {
  profile_id: string;
  channel_id: string;
  storage_key: string;
  playback_url: string | null;
  commentCount?: number;
  commentsEnabled?: boolean;
  likedByViewer?: boolean;
  viewerReaction?: VideoReactionValue;
  savedByViewer?: boolean;
  initialResumeSeconds?: number | null;
  watchHistoryPaused?: boolean;
  channelSubscriberCount?: number;
  subscribedByViewer?: boolean;
  isOwnChannel?: boolean;
}

export type GetVideoByIdResult =
  | { status: "ready"; video: WatchVideoData; relatedVideos: FeedVideo[] }
  | { status: "playback_error"; video: WatchVideoData; relatedVideos: FeedVideo[] }
  | { status: "not_found" };

export interface WatchVideoMetadata {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
  visibility: VideoVisibility | string;
}

export interface SearchVideosOptions {
  limit?: number;
}

export type VideoSortOption = "latest" | "popular";

export interface CreatorVideoRow {
  id: string;
  profile_id: string;
  channel_id: string;
  title: string;
  description: string;
  category: string | null;
  language: string | null;
  region?: string | null;
  area?: string | null;
  tags: string[] | null;
  audience: VideoAudience;
  visibility: VideoVisibility;
  comments_enabled?: boolean | null;
  status: VideoStatus;
  processing_error: string | null;
  thumbnail_url: string | null;
  thumbnail_storage_key: string | null;
  file_size_bytes: number | null;
  view_count: number | null;
  like_count: number | null;
  comment_count?: number | null;
  created_at: string;
  updated_at: string | null;
  channels?: FeedChannel | FeedChannel[] | null;
}

export interface CreatorVideoItem {
  id: string;
  profile_id: string;
  channel_id: string;
  title: string;
  description: string;
  category: string | null;
  language: string | null;
  region: string | null;
  area?: string | null;
  tags: string[];
  audience: VideoAudience;
  visibility: VideoVisibility;
  comments_enabled: boolean;
  status: VideoStatus;
  processing_error: string | null;
  thumbnail_url: string | null;
  file_size_bytes: number;
  view_count: number;
  like_count: number;
  dislike_count?: number;
  comment_count: number;
  created_at: string;
  updated_at: string | null;
  channel_name: string | null;
  channel_handle: string | null;
}

export interface CreatorVideosStatusCounts {
  total: number;
  draft: number;
  uploaded: number;
  processing: number;
  ready: number;
  failed: number;
}

export interface CreatorVideosResult {
  status: "ok" | "unauthenticated" | "no_channel" | "error";
  channel: Channel | null;
  videos: CreatorVideoItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  usedBytes: number;
  quotaBytes: number;
  statusCounts: CreatorVideosStatusCounts;
}

export type GetCreatorVideoByIdResult =
  | { status: "ok"; video: CreatorVideoItem }
  | { status: "unauthenticated" | "not_found" | "error" };

export interface UpdateVideoDetailsInput {
  title: string;
  description: string;
  category: string;
  language: string;
  tags: string[];
  audience: VideoAudience;
  visibility: VideoVisibility;
  comments_enabled: boolean;
  region: string | null;
  area?: string | null;
}

export type UpdateVideoDetailsResult =
  | { status: "ok"; video: CreatorVideoItem }
  | {
      status: "unauthenticated" | "not_found" | "validation_error" | "error";
      message: string;
    };

export type DeleteVideoResult =
  | { status: "ok"; videoId: string }
  | {
      status: "unauthenticated" | "not_found" | "error";
      message: string;
    };

export type VideoStatusTone = "muted" | "info" | "warning" | "success" | "danger";

export interface VideoStatusBadgeMeta {
  status: VideoStatus;
  label: string;
  description: string;
  tone: VideoStatusTone;
}

export type RecordVideoViewResult =
  | { status: "ok"; counted: boolean; newViewCount: number }
  | { status: "not_found" | "error" };

export type LikeVideoResult =
  | { status: "ok"; liked: boolean; likeCount: number }
  | {
      status:
        | "unauthenticated"
        | "no_profile"
        | "not_found"
        | "forbidden"
        | "error";
      message: string;
    };

export type SetVideoReactionResult =
  | { status: "ok"; reaction: VideoReactionValue; likeCount: number }
  | {
      status:
        | "unauthenticated"
        | "no_profile"
        | "not_found"
        | "forbidden"
        | "invalid"
        | "error";
      message: string;
    };

export type SaveVideoResult =
  | { status: "ok"; saved: boolean }
  | {
      status:
        | "unauthenticated"
        | "no_profile"
        | "not_found"
        | "forbidden"
        | "cap_reached"
        | "error";
      message: string;
    };

export type RecordWatchProgressResult =
  | { status: "recorded"; progressSeconds: number }
  | { status: "completed"; progressSeconds: number }
  | { status: "paused"; progressSeconds: number }
  | {
      status:
        | "unauthenticated"
        | "no_profile"
        | "not_found"
        | "invalid"
        | "error";
      message: string;
    };

export interface SavedVideoItem extends FeedVideo {
  saved_at: string;
}

export interface LikedVideoItem extends FeedVideo {
  liked_at: string;
}

export interface HistoryVideoItem extends FeedVideo {
  progress_seconds: number;
  last_watched_at: string;
}

export interface PagedLibraryResult<T> {
  status: "ok" | "unauthenticated" | "error";
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasMore: boolean;
  watchHistoryPaused?: boolean;
}

export type MutateHistoryResult =
  | { status: "ok"; paused?: boolean }
  | {
      status: "unauthenticated" | "no_profile" | "invalid" | "error";
      message: string;
    };

export type LocalFeedTier = "district" | "neighbor" | "karnataka";

export interface LocalFeedVideo extends FeedVideo {
  localTier: LocalFeedTier;
}

export interface GetLocalFeedResult {
  region: string | null;
  videos: LocalFeedVideo[];
  hasMore: boolean;
  loadError: boolean;
  tierCounts: {
    district: number;
    neighbor: number;
    karnataka: number;
  };
}

export interface ShortFeedItem extends WatchVideoData {
  is_short: true;
  duration_seconds: number | null;
  width: number | null;
  height: number | null;
}

export type GetPublicShortsResult =
  | {
      status: "ok";
      shorts: ShortFeedItem[];
      page: number;
      pageSize: number;
      hasMore: boolean;
      isSignedIn: boolean;
    }
  | {
      status: "error";
      shorts: ShortFeedItem[];
      page: number;
      pageSize: number;
      hasMore: boolean;
      isSignedIn: boolean;
    };

export type HomeFeedMode = "for_you" | "latest";

export interface LatestVideosPageResult {
  videos: FeedVideo[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  loadError: boolean;
}

export interface TrendingRegionVideosResult {
  videos: FeedVideo[];
  usedFallback: boolean;
  loadError: boolean;
}

export type GetShortPlaybackResult =
  | { status: "ok"; playbackUrl: string }
  | { status: "not_found" }
  | { status: "error" };
