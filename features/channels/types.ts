export type ChannelImageKind = "avatar" | "banner";

export interface Channel {
  id: string;
  profile_id: string;
  channel_name: string;
  handle: string;
  description: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  avatar_storage_key?: string | null;
  banner_storage_key?: string | null;
  subscriber_count: number;
  region?: string | null;
  area?: string | null;
  primary_category?: string | null;
  is_verified_local?: boolean;
  is_featured?: boolean;
  featured_note?: string | null;
  featured_video_id?: string | null;
  created_at?: string;
}

export interface ChannelSummary {
  channel_name: string | null;
  handle: string | null;
  avatar_url: string | null;
  avatar_storage_key?: string | null;
  subscriber_count?: number | null;
}

export interface ChannelWithOwner extends Channel {
  owner: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
}

export interface SubscribedChannel {
  id: string;
  channel_name: string;
  handle: string;
  avatar_url: string | null;
  subscriber_count: number;
  subscribed_at: string;
}

export interface ChannelViewerState {
  isSignedIn: boolean;
  isOwnChannel: boolean;
  isSubscribed: boolean;
}

export type SubscriptionMutationResult =
  | { status: "ok"; subscribed: boolean; subscriberCount: number }
  | {
      status:
        | "unauthenticated"
        | "self_subscribe"
        | "no_public_videos"
        | "not_found"
        | "error";
      message: string;
    };

export interface UserSubscriptionsFeedResult {
  status: "ok" | "unauthenticated" | "error";
  channels: SubscribedChannel[];
  activeChannelId: string | null;
  videos: import("@/features/videos/types").FeedVideo[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface SidebarSubscriptionSummary {
  isSignedIn: boolean;
  channels: SubscribedChannel[];
  allChannelIds: string[];
  watchLaterCount?: number;
  loadError: boolean;
}

export type UpdateChannelRegionResult =
  | { status: "ok"; channelId: string; region: string | null }
  | {
      status: "unauthenticated" | "no_channel" | "invalid" | "error";
      message: string;
    };

export interface ChannelDefaults {
  region: string | null;
  area: string | null;
  primary_category: string | null;
}

export type UpdateChannelDefaultsResult =
  | {
      status: "ok";
      channelId: string;
      region: string | null;
      area: string | null;
      primary_category: string | null;
    }
  | {
      status: "unauthenticated" | "no_channel" | "invalid" | "error";
      message: string;
    };

export interface CreatorDirectoryItem {
  id: string;
  channel_name: string;
  handle: string;
  description: string | null;
  avatar_url: string | null;
  subscriber_count: number;
  area: string | null;
  primary_category: string | null;
  is_verified_local: boolean;
  is_featured: boolean;
  featured_note: string | null;
  readyVideoCount: number;
}

export interface CreatorsDirectoryResult {
  creators: CreatorDirectoryItem[];
  featured: CreatorDirectoryItem[];
  loadError: boolean;
  curationUnavailable: boolean;
}

export type ChannelTab = "home" | "videos" | "shorts" | "about";
export type ChannelVideoSort = "latest" | "popular" | "oldest";

export interface ChannelStats {
  videoCount: number;
  shortCount: number;
  totalViews: number;
}

export interface ChannelHomeShelves {
  featuredVideo: import("@/features/videos/types").FeedVideo | null;
  latestVideos: import("@/features/videos/types").FeedVideo[];
  popularVideos: import("@/features/videos/types").FeedVideo[];
  shorts: import("@/features/videos/types").FeedVideo[];
  loadError: boolean;
}

export interface ChannelTabVideosResult {
  videos: import("@/features/videos/types").FeedVideo[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  loadError: boolean;
}
