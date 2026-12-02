export interface Channel {
  id: string;
  profile_id: string;
  channel_name: string;
  handle: string;
  description: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  subscriber_count: number;
}

export interface ChannelSummary {
  channel_name: string | null;
  handle: string | null;
  avatar_url: string | null;
}

export interface ChannelWithOwner extends Channel {
  owner: {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  } | null;
}
