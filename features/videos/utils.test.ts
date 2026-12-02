import { describe, expect, it } from "vitest";
import {
  canWatchVideo,
  filterAndSortVideos,
  formatUploadDate,
  formatViews,
  getVideoChannel,
  isUuid,
  matchesCategory,
  normalizeSearchQuery,
  timeAgo,
  toFeedVideo,
} from "./utils";
import type { FeedVideo } from "./types";

describe("features/videos/utils", () => {
  it("formats view counts into readable strings", () => {
    expect(formatViews(null)).toBe("0 views");
    expect(formatViews(-5)).toBe("0 views");
    expect(formatViews(420)).toBe("420 views");
    expect(formatViews(1_500)).toBe("1.5K views");
    expect(formatViews(2_300_000)).toBe("2.3M views");
  });

  it("formats relative timestamps and handles invalid/empty values safely", () => {
    const now = Date.parse("2026-12-01T12:00:00.000Z");

    expect(timeAgo("", now)).toBe("");
    expect(timeAgo("not-a-date", now)).toBe("");
    expect(timeAgo("2026-12-01T11:45:00.000Z", now)).toBe("15m ago");
    expect(timeAgo("2026-12-01T09:00:00.000Z", now)).toBe("3h ago");
    expect(timeAgo("2026-11-28T12:00:00.000Z", now)).toBe("3d ago");
  });

  it("extracts channel metadata from array or object relations", () => {
    const single = toFeedVideo({
      id: "v1",
      title: "Test",
      status: "ready",
      visibility: "public",
    });
    expect(getVideoChannel(single)).toBeNull();

    const withArray: FeedVideo = {
      ...single,
      channels: [{ channel_name: "A", handle: "a", avatar_url: null }],
    };
    expect(getVideoChannel(withArray)?.handle).toBe("a");
  });

  it("matches categories by language, category, or tags", () => {
    const kannadaVideo: FeedVideo = {
      ...toFeedVideo({
        id: "v1",
        title: "Farm sensor",
        status: "ready",
        visibility: "public",
      }),
      language: "Kannada",
      category: "AgriTech",
      tags: ["iot"],
    };

    expect(matchesCategory(kannadaVideo, "All")).toBe(true);
    expect(matchesCategory(kannadaVideo, "Kannada Hub")).toBe(true);
    expect(matchesCategory(kannadaVideo, "AgriTech")).toBe(true);
    expect(matchesCategory(kannadaVideo, "Hindi")).toBe(false);
  });

  it("filters and sorts videos by popular and latest without mutating input", () => {
    const videos: FeedVideo[] = [
      {
        ...toFeedVideo({
          id: "older",
          title: "Older",
          status: "ready",
          visibility: "public",
        }),
        created_at: "2026-11-01T00:00:00.000Z",
        view_count: 500,
      },
      {
        ...toFeedVideo({
          id: "newer",
          title: "Newer",
          status: "ready",
          visibility: "public",
        }),
        created_at: "2026-11-20T00:00:00.000Z",
        view_count: 100,
      },
    ];

    const byLatest = filterAndSortVideos(videos, "All", "latest");
    expect(byLatest.map((v) => v.id)).toEqual(["newer", "older"]);

    const byPopular = filterAndSortVideos(videos, "All", "popular");
    expect(byPopular.map((v) => v.id)).toEqual(["older", "newer"]);
    expect(videos[0]?.id).toBe("older");
  });

  it("normalizes search queries", () => {
    expect(normalizeSearchQuery("   kannada   tech  ")).toBe("kannada tech");
    expect(normalizeSearchQuery("   ")).toBe("");
  });

  it("preserves feed metadata fields in toFeedVideo", () => {
    const normalized = toFeedVideo({
      id: "v2",
      title: "Farm Tech",
      status: "ready",
      visibility: "public",
      description: "Details",
      category: "AgriTech",
      language: "Kannada",
      tags: ["agritech"],
      thumbnail_url: "https://cdn.example.com/v2.jpg",
      created_at: "2026-12-01T10:00:00.000Z",
      view_count: 99,
      channels: {
        channel_name: "Agri Hub",
        handle: "agrihub",
        avatar_url: null,
      },
    });

    expect(normalized.thumbnail_url).toBe("https://cdn.example.com/v2.jpg");
    expect(normalized.view_count).toBe(99);
    expect(normalized.created_at).toBe("2026-12-01T10:00:00.000Z");
    expect(getVideoChannel(normalized)?.channel_name).toBe("Agri Hub");
  });

  it("validates UUID strings and formats upload dates", () => {
    expect(isUuid("1b76f810-c13f-498a-8d7e-abbc5a84c6da")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(formatUploadDate("")).toBe("");
    expect(formatUploadDate("invalid")).toBe("");
    expect(formatUploadDate("2026-11-21T10:00:00.000Z")).toContain("2026");
  });

  it("enforces readiness and visibility rules in canWatchVideo", () => {
    expect(
      canWatchVideo(
        { status: "draft", visibility: "public", profile_id: "p1" },
        "p1",
      ),
    ).toBe(false);
    expect(
      canWatchVideo(
        { status: "failed", visibility: "public", profile_id: "p1" },
        "p1",
      ),
    ).toBe(false);

    expect(
      canWatchVideo(
        { status: "ready", visibility: "public", profile_id: "p1" },
        null,
      ),
    ).toBe(true);
    expect(
      canWatchVideo(
        { status: "ready", visibility: "unlisted", profile_id: "p1" },
        null,
      ),
    ).toBe(true);

    expect(
      canWatchVideo(
        { status: "ready", visibility: "private", profile_id: "p1" },
        null,
      ),
    ).toBe(false);
    expect(
      canWatchVideo(
        { status: "ready", visibility: "private", profile_id: "p1" },
        "p2",
      ),
    ).toBe(false);
    expect(
      canWatchVideo(
        { status: "ready", visibility: "private", profile_id: "p1" },
        "p1",
      ),
    ).toBe(true);
  });
});
