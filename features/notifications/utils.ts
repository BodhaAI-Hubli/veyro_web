import type {
  NotificationFilter,
  NotificationItem,
  NotificationSection,
  NotificationType,
} from "./types";

const ALLOWED_NOTIFICATION_TYPES = new Set<NotificationType>([
  "subscription",
  "comment",
  "reply",
  "new_video",
  "like",
  "channel_update",
]);

const HIGH_PRIORITY_TYPES = new Set<NotificationType>([
  "new_video",
  "channel_update",
  "comment",
  "reply",
  "subscription",
]);

const IMPORTANT_WINDOW_MS = 48 * 60 * 60 * 1000; // 48 hours

export const DEFAULT_NOTIFICATIONS_LIMIT = 30;
export const MAX_NOTIFICATIONS_LIMIT = 50;

export function normalizeNotificationFilter(
  raw?: string | string[] | null,
): NotificationFilter {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  return value === "unread" ? "unread" : "all";
}

export function clampNotificationLimit(
  raw?: string | number | null,
): number {
  const parsed =
    typeof raw === "number"
      ? raw
      : typeof raw === "string"
        ? Number.parseInt(raw, 10)
        : DEFAULT_NOTIFICATIONS_LIMIT;
  if (!Number.isFinite(parsed)) return DEFAULT_NOTIFICATIONS_LIMIT;
  return Math.max(1, Math.min(MAX_NOTIFICATIONS_LIMIT, Math.floor(parsed)));
}

export function normalizeNotificationType(raw: unknown): NotificationType {
  if (typeof raw === "string") {
    const clean = raw.trim().toLowerCase() as NotificationType;
    if (ALLOWED_NOTIFICATION_TYPES.has(clean)) {
      return clean;
    }
  }
  return "comment";
}

/**
 * Only allow relative in-app paths starting with a single `/`.
 * Rejects protocol-relative `//`, external origins, and `javascript:` URLs.
 */
export function sanitizeNotificationTargetUrl(
  raw: string | null | undefined,
  fallback = "/",
): string {
  const clean = raw?.trim();
  if (
    clean &&
    clean.startsWith("/") &&
    !clean.startsWith("//") &&
    !clean.includes("\\") &&
    !/[\r\n]/.test(clean)
  ) {
    return clean;
  }
  return fallback;
}

/** Build a safe default destination URL when a legacy row has no stored `target_url`. */
export function buildFallbackTargetUrl(options: {
  type: NotificationType;
  videoId?: string | null;
  isShort?: boolean;
  actorHandle?: string | null;
}): string {
  if (options.videoId) {
    return options.type === "new_video" && options.isShort
      ? `/shorts/${options.videoId}`
      : `/watch/${options.videoId}`;
  }
  if (options.actorHandle) {
    return `/channel/${options.actorHandle}`;
  }
  return "/studio";
}

/** Build readable notification text when legacy rows omit `message`. */
export function buildFallbackNotificationMessage(options: {
  type: NotificationType;
  videoTitle?: string | null;
  isShort?: boolean;
}): string {
  const cleanTitle = options.videoTitle?.trim();
  switch (options.type) {
    case "subscription":
      return "subscribed to your channel.";
    case "new_video":
      if (cleanTitle) {
        return options.isShort
          ? `uploaded a Short: "${cleanTitle}"`
          : `uploaded: "${cleanTitle}"`;
      }
      return options.isShort ? "uploaded a new Short." : "uploaded a new video.";
    case "comment":
      return cleanTitle
        ? `commented on "${cleanTitle}".`
        : "commented on your video.";
    case "reply":
      return cleanTitle
        ? `replied on "${cleanTitle}".`
        : "replied to your comment.";
    case "like":
      return cleanTitle
        ? `liked your video "${cleanTitle}".`
        : "liked your video.";
    case "channel_update":
      return "posted a channel update.";
  }
}

/**
 * Determine whether a notification belongs in YouTube's `Important` section:
 * - Any unread notification, OR
 * - A recent (<= 48h) high-priority event (`new_video`, `comment`, `reply`, `subscription`).
 */
export function isImportantNotification(
  item: NotificationItem,
  nowMs: number | null,
): boolean {
  if (!item.isRead) return true;
  if (nowMs === null) return false;
  if (!HIGH_PRIORITY_TYPES.has(item.type)) return false;

  const createdMs = Date.parse(item.createdAt);
  if (!Number.isFinite(createdMs)) return false;
  return nowMs - createdMs <= IMPORTANT_WINDOW_MS;
}

/**
 * Split notifications into YouTube-style `Important` and `More notifications`
 * sections, omitting empty sections cleanly.
 */
export function groupNotificationsByImportance(
  items: NotificationItem[],
  nowMs: number | null,
): NotificationSection[] {
  const important: NotificationItem[] = [];
  const more: NotificationItem[] = [];

  for (const item of items) {
    if (isImportantNotification(item, nowMs)) {
      important.push(item);
    } else {
      more.push(item);
    }
  }

  const sections: NotificationSection[] = [];
  if (important.length > 0) {
    sections.push({ label: "Important", items: important });
  }
  if (more.length > 0) {
    sections.push({ label: "More notifications", items: more });
  }
  return sections;
}

/** Return the muteable channel ID for a notification (prefers the actor's channel). */
export function getMuteTargetChannelId(item: NotificationItem): string | null {
  return (
    item.actorChannelId ??
    (item.type === "new_video" || item.type === "channel_update"
      ? item.channelId
      : null)
  );
}
