import { describe, expect, it } from "vitest";
import type { NotificationItem, NotificationType } from "./types";
import {
  buildFallbackNotificationMessage,
  buildFallbackTargetUrl,
  clampNotificationLimit,
  getMuteTargetChannelId,
  groupNotificationsByImportance,
  isImportantNotification,
  normalizeNotificationFilter,
  normalizeNotificationType,
  sanitizeNotificationTargetUrl,
} from "./utils";

function makeItem(
  id: string,
  overrides: Partial<NotificationItem> & { type?: NotificationType } = {},
): NotificationItem {
  return {
    id,
    type: "new_video",
    title: "New upload",
    message: "uploaded a video",
    targetUrl: `/watch/${id}`,
    isRead: false,
    createdAt: "2026-12-31T10:00:00Z",
    actorName: "Hubli Creator",
    actorHandle: "hublicreator",
    actorAvatarUrl: null,
    actorChannelId: "ch-actor",
    videoId: id,
    videoTitle: "Test",
    videoThumbnailUrl: null,
    commentId: null,
    channelId: "ch-target",
    ...overrides,
  };
}

describe("features/notifications/utils", () => {
  it("normalizes filters, limits, and live notification types", () => {
    expect(normalizeNotificationFilter("unread")).toBe("unread");
    expect(normalizeNotificationFilter("UNREAD")).toBe("unread");
    expect(normalizeNotificationFilter("all")).toBe("all");
    expect(normalizeNotificationFilter(undefined)).toBe("all");

    expect(clampNotificationLimit(undefined)).toBe(30);
    expect(clampNotificationLimit("0")).toBe(1);
    expect(clampNotificationLimit("999")).toBe(50);
    expect(clampNotificationLimit("15")).toBe(15);

    expect(normalizeNotificationType("subscription")).toBe("subscription");
    expect(normalizeNotificationType("comment")).toBe("comment");
    expect(normalizeNotificationType("reply")).toBe("reply");
    expect(normalizeNotificationType("new_video")).toBe("new_video");
    expect(normalizeNotificationType("like")).toBe("like");
    expect(normalizeNotificationType("channel_update")).toBe("channel_update");
    expect(normalizeNotificationType("unknown")).toBe("comment");
  });

  it("rejects unsafe target URLs and builds safe fallbacks", () => {
    expect(sanitizeNotificationTargetUrl("/watch/abc")).toBe("/watch/abc");
    expect(sanitizeNotificationTargetUrl("//evil.com/x")).toBe("/");
    expect(sanitizeNotificationTargetUrl("https://evil.com/x")).toBe("/");
    expect(sanitizeNotificationTargetUrl("javascript:alert(1)")).toBe("/");
    expect(sanitizeNotificationTargetUrl(null, "/studio")).toBe("/studio");

    expect(
      buildFallbackTargetUrl({ type: "new_video", videoId: "v1", isShort: true }),
    ).toBe("/shorts/v1");
    expect(
      buildFallbackTargetUrl({ type: "comment", videoId: "v1", isShort: false }),
    ).toBe("/watch/v1");
    expect(
      buildFallbackTargetUrl({ type: "subscription", actorHandle: "hubli" }),
    ).toBe("/channel/hubli");

    expect(
      buildFallbackNotificationMessage({ type: "subscription" }),
    ).toBe("subscribed to your channel.");
    expect(
      buildFallbackNotificationMessage({
        type: "like",
        videoTitle: "Hubli Food",
      }),
    ).toBe('liked your video "Hubli Food".');
  });

  it("splits notifications into Important and More notifications cleanly", () => {
    const nowMs = Date.parse("2026-12-31T12:00:00Z");

    const unreadOld = makeItem("1", {
      isRead: false,
      createdAt: "2026-12-01T10:00:00Z",
    });
    const recentReadUpload = makeItem("2", {
      isRead: true,
      type: "new_video",
      createdAt: "2026-12-30T14:00:00Z",
    });
    const oldReadUpload = makeItem("3", {
      isRead: true,
      type: "new_video",
      createdAt: "2026-12-20T10:00:00Z",
    });
    const readLike = makeItem("4", {
      isRead: true,
      type: "like",
      createdAt: "2026-12-31T11:00:00Z",
    });

    const recentChannelUpdate = makeItem("5", {
      isRead: true,
      type: "channel_update",
      createdAt: "2026-12-30T16:00:00Z",
    });

    expect(isImportantNotification(unreadOld, nowMs)).toBe(true);
    expect(isImportantNotification(recentReadUpload, nowMs)).toBe(true);
    expect(isImportantNotification(recentChannelUpdate, nowMs)).toBe(true);
    expect(isImportantNotification(oldReadUpload, nowMs)).toBe(false);
    expect(isImportantNotification(readLike, nowMs)).toBe(false);

    const sections = groupNotificationsByImportance(
      [unreadOld, recentReadUpload, recentChannelUpdate, oldReadUpload, readLike],
      nowMs,
    );
    expect(sections.map((s) => s.label)).toEqual([
      "Important",
      "More notifications",
    ]);
    expect(sections[0]?.items.map((i) => i.id)).toEqual(["1", "2", "5"]);
    expect(sections[1]?.items.map((i) => i.id)).toEqual(["3", "4"]);
  });

  it("picks the actor channel ID for muting (and video channel for new_video)", () => {
    expect(
      getMuteTargetChannelId(
        makeItem("1", { type: "subscription", actorChannelId: "ch-b", channelId: "ch-a" }),
      ),
    ).toBe("ch-b");
    expect(
      getMuteTargetChannelId(
        makeItem("2", { type: "new_video", actorChannelId: null, channelId: "ch-creator" }),
      ),
    ).toBe("ch-creator");
    expect(
      getMuteTargetChannelId(
        makeItem("4", { type: "channel_update", actorChannelId: null, channelId: "ch-creator" }),
      ),
    ).toBe("ch-creator");
    expect(
      getMuteTargetChannelId(
        makeItem("3", { type: "comment", actorChannelId: null, channelId: "ch-owner" }),
      ),
    ).toBeNull();
  });
});
