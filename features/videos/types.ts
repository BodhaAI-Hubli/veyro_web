import type { ChannelSummary } from "@/features/channels/types";

export type VideoStatus = "draft" | "uploaded" | "processing" | "ready" | "failed";

export type VideoVisibility = "private" | "unlisted" | "public";

export type VideoAudience = "made_for_kids" | "not_made_for_kids";

export interface VideoRecord {
  id: string;
  profile_id: string;
  channel_id: string;
  title: string;
  description: string | null;
  category: string | null;
  language: string | null;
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
  created_at: string;
}

/** Projection queried by the public home feed and search. */
export interface PublicVideoRow {
  id: string;
  title: string;
  status: VideoStatus | string;
  visibility: VideoVisibility | string;
  description?: string | null;
  category?: string | null;
  language?: string | null;
  tags?: string[] | null;
  thumbnail_url?: string | null;
  thumbnail_storage_key?: string | null;
  created_at?: string | null;
  view_count?: number | null;
  channels?: FeedChannel | FeedChannel[] | null;
}

export type FeedChannel = ChannelSummary;

export interface FeedVideo {
  id: string;
  title: string;
  status?: VideoStatus | string;
  visibility?: VideoVisibility | string;
  description: string | null;
  category: string | null;
  language: string | null;
  tags: string[] | null;
  thumbnail_url: string | null;
  created_at: string;
  view_count: number | null;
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

export interface WatchVideoData extends FeedVideo {
  profile_id: string;
  channel_id: string;
  storage_key: string;
  playback_url: string | null;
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
