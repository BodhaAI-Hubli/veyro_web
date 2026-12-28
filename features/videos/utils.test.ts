import { describe, expect, it } from "vitest";
import {
  buildForYouFeed,
  canWatchVideo,
  filterAndSortVideos,
  filterPublicHomeVideos,
  formatCompactCount,
  formatCreatorProcessingError,
  formatDurationBadge,
  formatFixedUtcDate,
  formatLikes,
  formatStorageBytes,
  formatSubscribers,
  formatUploadDate,
  formatViews,
  getVideoChannel,
  getVideoStatusBadgeMeta,
  isPublicHomeVideo,
  isUuid,
  matchesCategory,
  normalizeSearchQuery,
  resolveTrendingInDistrictResult,
  selectTrendingInDistrictVideos,
  timeAgo,
  toFeedVideo,
  validateVideoMetadataInput,
} from "./utils";
import type { FeedVideo } from "./types";

describe("features/videos/utils", () => {
  it("formats engagement counts using Indian compact notation", () => {
    expect(formatCompactCount(null)).toBe("0");
    expect(formatCompactCount(1_000)).toBe("1K");
    expect(formatCompactCount(1_200)).toBe("1.2K");
    expect(formatCompactCount(340_000)).toBe("3.4L");
    expect(formatCompactCount(12_000_000)).toBe("1.2Cr");

    expect(formatViews(null)).toBe("0 views");
    expect(formatViews(-5)).toBe("0 views");
    expect(formatViews(1)).toBe("1 view");
    expect(formatViews(420)).toBe("420 views");
    expect(formatViews(1_500)).toBe("1.5K views");
    expect(formatViews(2_300_000)).toBe("23L views");

    expect(formatLikes(1)).toBe("1 like");
    expect(formatLikes(340_000)).toBe("3.4L likes");

    expect(formatSubscribers(null)).toBe("0 subscribers");
    expect(formatSubscribers(1)).toBe("1 subscriber");
    expect(formatSubscribers(1_000)).toBe("1K subscribers");
    expect(formatSubscribers(1_500)).toBe("1.5K subscribers");
    expect(formatSubscribers(2_300_000)).toBe("23L subscribers");
  });

  it("formats relative timestamps deterministically with fixed nowMs", () => {
    const now = Date.parse("2026-12-01T12:00:00.000Z");

    expect(timeAgo("", now)).toBe("");
    expect(timeAgo("not-a-date", now)).toBe("");
    expect(timeAgo("2026-12-01T11:45:00.000Z", Number.NaN)).toBe("");
    expect(timeAgo("2026-12-01T11:45:00.000Z", now)).toBe("15m ago");
    expect(timeAgo("2026-12-01T09:00:00.000Z", now)).toBe("3h ago");
    expect(timeAgo("2026-11-28T12:00:00.000Z", now)).toBe("3d ago");
    expect(timeAgo("2026-10-01T12:00:00.000Z", now)).toBe("1 Oct 2026");
    expect(formatFixedUtcDate("2026-12-12T00:05:00.000Z")).toBe("12 Dec 2026");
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

  it("validates creator-editable video metadata strictly", () => {
    const valid = validateVideoMetadataInput({
      title: "  My Video Title  ",
      description: "  Hello world  ",
      category: "Technology",
      language: "Kannada",
      tags: [" tech ", "Tech", "veyro"],
      audience: "not_made_for_kids",
      visibility: "unlisted",
      status: "ready",
      view_count: 9999,
    });

    expect(valid).toEqual({
      ok: true,
      data: {
        title: "My Video Title",
        description: "Hello world",
        category: "Technology",
        language: "Kannada",
        tags: ["tech", "veyro"],
        audience: "not_made_for_kids",
        visibility: "unlisted",
        comments_enabled: true,
        region: null,
      },
    });

    expect(
      validateVideoMetadataInput({
        title: "   ",
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "public",
      }).ok,
    ).toBe(false);

    expect(
      validateVideoMetadataInput({
        title: "A".repeat(101),
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "public",
      }).ok,
    ).toBe(false);

    expect(
      validateVideoMetadataInput({
        title: "Valid",
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "deleted",
      }).ok,
    ).toBe(false);

    expect(
      validateVideoMetadataInput({
        title: "Valid",
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "public",
        tags: Array.from({ length: 31 }, (_, idx) => `tag-${idx}`),
      }).ok,
    ).toBe(false);

    const emptyDesc = validateVideoMetadataInput({
      title: "Empty Desc",
      description: "",
      category: "Technology",
      language: "Kannada",
      audience: "not_made_for_kids",
      visibility: "public",
    });
    expect(emptyDesc).toEqual({
      ok: true,
      data: {
        title: "Empty Desc",
        description: "",
        category: "Technology",
        language: "Kannada",
        tags: [],
        audience: "not_made_for_kids",
        visibility: "public",
        comments_enabled: true,
        region: null,
      },
    });

    const whitespaceDesc = validateVideoMetadataInput({
      title: "Whitespace Desc",
      description: "   \n\t  ",
      category: "Technology",
      language: "Kannada",
      audience: "not_made_for_kids",
      visibility: "private",
      comments_enabled: false,
    });
    expect(whitespaceDesc).toEqual({
      ok: true,
      data: {
        title: "Whitespace Desc",
        description: "",
        category: "Technology",
        language: "Kannada",
        tags: [],
        audience: "not_made_for_kids",
        visibility: "private",
        comments_enabled: false,
        region: null,
      },
    });

    expect(
      validateVideoMetadataInput({
        title: "Valid Region",
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "public",
        region: "mysuru",
      }),
    ).toEqual({
      ok: true,
      data: {
        title: "Valid Region",
        description: "",
        category: "Technology",
        language: "Kannada",
        tags: [],
        audience: "not_made_for_kids",
        visibility: "public",
        comments_enabled: true,
        region: "mysuru",
      },
    });

    expect(
      validateVideoMetadataInput({
        title: "Invalid Region",
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "public",
        region: "mumbai",
      }).ok,
    ).toBe(false);

    expect(
      validateVideoMetadataInput({
        title: "Invalid Comments Flag",
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "public",
        comments_enabled: "no",
      }).ok,
    ).toBe(false);

    expect(
      validateVideoMetadataInput({
        title: "Valid Area",
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "public",
        area: "vidyanagar",
      }),
    ).toEqual({
      ok: true,
      data: {
        title: "Valid Area",
        description: "",
        category: "Technology",
        language: "Kannada",
        tags: [],
        audience: "not_made_for_kids",
        visibility: "public",
        comments_enabled: true,
        region: null,
        area: "vidyanagar",
      },
    });

    expect(
      validateVideoMetadataInput({
        title: "Invalid Area",
        category: "Technology",
        language: "Kannada",
        audience: "not_made_for_kids",
        visibility: "public",
        area: "not-a-hubli-area",
      }).ok,
    ).toBe(false);
  });

  it("returns friendly status metadata and sanitizes processing errors", () => {
    expect(getVideoStatusBadgeMeta("ready").label).toBe("Ready");
    expect(getVideoStatusBadgeMeta("failed").tone).toBe("danger");

    expect(
      formatCreatorProcessingError("File exceeded 100 MB budget limit"),
    ).toContain("100 MB");
    expect(
      formatCreatorProcessingError(
        "PGRST116 select * from videos at https://internal.supabase.co/error",
      ),
    ).not.toContain("supabase.co");
    expect(
      formatCreatorProcessingError("Uploaded video duration exceeds limit."),
    ).toBe("Uploaded video duration exceeds limit.");
  });

  it("formats storage bytes accurately", () => {
    expect(formatStorageBytes(0)).toBe("0 MB");
    expect(formatStorageBytes(50 * 1024 * 1024)).toBe("50.0 MB");
    expect(formatStorageBytes(2 * 1024 * 1024 * 1024)).toBe("2.00 GB");
  });

  it("formats duration badges only when duration is positive", () => {
    expect(formatDurationBadge(null)).toBeNull();
    expect(formatDurationBadge(0)).toBeNull();
    expect(formatDurationBadge(9)).toBe("0:09");
    expect(formatDurationBadge(45)).toBe("0:45");
    expect(formatDurationBadge(95)).toBe("1:35");
    expect(formatDurationBadge(3661)).toBe("1:01:01");
  });

  it("excludes Shorts, private, unlisted, and non-ready items from Home feeds", () => {
    const base: FeedVideo = {
      id: "11111111-1111-4111-8111-111111111111",
      channel_id: "c1",
      title: "Public Video",
      status: "ready",
      visibility: "public",
      description: null,
      category: "Tech",
      language: "Kannada",
      region: "dharwad",
      tags: null,
      thumbnail_url: null,
      duration_seconds: 120,
      is_short: false,
      created_at: "2026-12-20T10:00:00.000Z",
      view_count: 100,
      like_count: 10,
      channels: null,
    };

    expect(isPublicHomeVideo(base)).toBe(true);
    expect(isPublicHomeVideo({ ...base, is_short: true })).toBe(false);
    expect(isPublicHomeVideo({ ...base, visibility: "private" })).toBe(false);
    expect(isPublicHomeVideo({ ...base, visibility: "unlisted" })).toBe(false);
    expect(isPublicHomeVideo({ ...base, status: "draft" })).toBe(false);

    const filtered = filterPublicHomeVideos([
      base,
      { ...base, id: "2", is_short: true },
      { ...base, id: "3", visibility: "unlisted" },
      { ...base, id: "4", visibility: "private" },
      { ...base, id: "5", status: "draft" },
    ]);
    expect(filtered.map((item) => item.id)).toEqual([base.id]);
  });

  it("orders For You feed by subscriptions, then district+language, then district/language, then newest, capped at 20", () => {
    const makeVideo = (
      id: string,
      overrides: Partial<FeedVideo> = {},
    ): FeedVideo => ({
      id,
      channel_id: "ch-other",
      title: `Video ${id}`,
      status: "ready",
      visibility: "public",
      description: null,
      category: "Tech",
      language: "English",
      region: "mysuru",
      tags: null,
      thumbnail_url: null,
      duration_seconds: 90,
      is_short: false,
      created_at: "2026-12-20T10:00:00.000Z",
      view_count: 10,
      like_count: 1,
      channels: null,
      ...overrides,
    });

    const newestFallback = makeVideo("v-newest-other", {
      created_at: "2026-12-24T12:00:00.000Z",
    });
    const regionOnly = makeVideo("v-region-only", {
      region: "dharwad",
      language: "English",
      created_at: "2026-12-19T12:00:00.000Z",
    });
    const regionAndLang = makeVideo("v-region-lang", {
      region: "dharwad",
      language: "Kannada",
      created_at: "2026-12-18T12:00:00.000Z",
    });
    const subscribedOld = makeVideo("v-sub", {
      channel_id: "ch-sub",
      region: "belagavi",
      language: "English",
      created_at: "2026-12-10T12:00:00.000Z",
    });
    const hiddenShort = makeVideo("v-short", {
      channel_id: "ch-sub",
      is_short: true,
    });

    const signedInOrder = buildForYouFeed({
      subscribedVideos: [subscribedOld, hiddenShort],
      regionalVideos: [regionOnly, regionAndLang],
      fallbackVideos: [newestFallback, subscribedOld],
      subscribedChannelIds: ["ch-sub"],
      preferredRegion: "dharwad",
      preferredLanguage: "Kannada",
      limit: 20,
    });

    expect(signedInOrder.map((v) => v.id)).toEqual([
      "v-sub",
      "v-region-lang",
      "v-region-only",
      "v-newest-other",
    ]);

    const signedOutOrder = buildForYouFeed({
      regionalVideos: [regionOnly, regionAndLang],
      fallbackVideos: [newestFallback],
      preferredRegion: "dharwad",
      preferredLanguage: "Kannada",
    });

    expect(signedOutOrder.map((v) => v.id)).toEqual([
      "v-region-lang",
      "v-region-only",
      "v-newest-other",
    ]);

    const capped = buildForYouFeed({
      fallbackVideos: Array.from({ length: 28 }, (_, index) =>
        makeVideo(`v-${index}`),
      ),
      limit: 50,
    });
    expect(capped).toHaveLength(20);
  });

  it("selects Trending in district within 30 days sorted by views and falls back honestly when empty", () => {
    const nowMs = Date.parse("2026-12-25T00:00:00.000Z");
    const sinceMs = nowMs - 30 * 24 * 60 * 60 * 1000;

    const makeVideo = (
      id: string,
      overrides: Partial<FeedVideo> = {},
    ): FeedVideo => ({
      id,
      title: `Video ${id}`,
      status: "ready",
      visibility: "public",
      description: null,
      category: "Tech",
      language: "Kannada",
      region: "dharwad",
      tags: null,
      thumbnail_url: null,
      duration_seconds: 100,
      is_short: false,
      created_at: "2026-12-20T00:00:00.000Z",
      view_count: 10,
      like_count: 0,
      channels: null,
      ...overrides,
    });

    const recent = selectTrendingInDistrictVideos(
      [
        makeVideo("low", { view_count: 5 }),
        makeVideo("high", { view_count: 500 }),
        makeVideo("old", {
          view_count: 9999,
          created_at: "2026-10-01T00:00:00.000Z",
        }),
        makeVideo("other-district", {
          region: "udupi",
          view_count: 9999,
        }),
        makeVideo("short", { is_short: true, view_count: 9999 }),
      ],
      "dharwad",
      sinceMs,
    );

    expect(recent.map((v) => v.id)).toEqual(["high", "low"]);

    const fallbackUsed = resolveTrendingInDistrictResult({
      recentTrending: [],
      allTimeDistrictFallback: [
        makeVideo("older-top", {
          view_count: 800,
          created_at: "2026-10-01T00:00:00.000Z",
        }),
      ],
      regionSlug: "dharwad",
    });
    expect(fallbackUsed.usedFallback).toBe(true);
    expect(fallbackUsed.videos.map((v) => v.id)).toEqual(["older-top"]);

    const totallyEmpty = resolveTrendingInDistrictResult({
      recentTrending: [],
      allTimeDistrictFallback: [],
      regionSlug: "dharwad",
    });
    expect(totallyEmpty.usedFallback).toBe(false);
    expect(totallyEmpty.videos).toEqual([]);
  });
});
