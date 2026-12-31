export type NotificationType =
  | "subscription"
  | "comment"
  | "reply"
  | "new_video"
  | "like"
  | "channel_update";

export type NotificationFilter = "all" | "unread";

export type NotificationSectionLabel = "Important" | "More notifications";

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  targetUrl: string;
  isRead: boolean;
  createdAt: string;
  actorName: string;
  actorHandle: string | null;
  actorAvatarUrl: string | null;
  actorChannelId: string | null;
  videoId: string | null;
  videoTitle: string | null;
  videoThumbnailUrl: string | null;
  commentId: string | null;
  channelId: string | null;
}

export interface NotificationSection {
  label: NotificationSectionLabel;
  items: NotificationItem[];
}

export type GetNotificationsResult =
  | {
      status: "ok";
      notifications: NotificationItem[];
      unreadCount: number;
      filter: NotificationFilter;
      hasMore: boolean;
    }
  | { status: "unauthenticated" | "no_profile" | "error" };

export type MarkNotificationReadResult =
  | { status: "ok"; id: string; unreadCount: number }
  | { status: "unauthenticated" | "invalid" | "not_found" | "error" };

export type HideNotificationResult =
  | { status: "ok"; id: string; unreadCount: number }
  | { status: "unauthenticated" | "invalid" | "not_found" | "error" };

export type MuteChannelResult =
  | { status: "ok"; channelId: string }
  | { status: "unauthenticated" | "invalid" | "not_found" | "error" };

export type MarkAllNotificationsReadResult =
  | { status: "ok"; updatedCount: number; unreadCount: number }
  | { status: "unauthenticated" | "error" };
