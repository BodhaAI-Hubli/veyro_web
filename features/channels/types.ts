export interface Channel {
  id: string;
  profile_id: string;
  channel_name: string;
  handle: string;
  description: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  subscriber_count: number;
  region?: string | null;
}

export interface ChannelSummary {
  channel_name: string | null;
  handle: string | null;
  avatar_url: string | null;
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
