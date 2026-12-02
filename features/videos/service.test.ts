import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockLimit,
  mockOrder,
  mockIlike,
  mockEq,
  mockSelect,
  mockFrom,
  mockCreateThumbnailPlaybackUrl,
} = vi.hoisted(() => {
  const limit = vi.fn();
  const order = vi.fn(() => ({ limit }));
  const ilike = vi.fn(() => ({ order }));
  const secondEq = vi.fn(() => ({ ilike, order }));
  const eq = vi.fn(() => ({ eq: secondEq }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const createThumbnailPlaybackUrl = vi.fn();
  return {
    mockLimit: limit,
    mockOrder: order,
    mockIlike: ilike,
    mockEq: eq,
    mockSelect: select,
    mockFrom: from,
    mockSecondEq: secondEq,
    mockCreateThumbnailPlaybackUrl: createThumbnailPlaybackUrl,
  };
});

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
}));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: {
    from: mockFrom,
  },
}));

vi.mock("@/lib/b2", () => ({
  createThumbnailPlaybackUrl: mockCreateThumbnailPlaybackUrl,
}));

import {
  PUBLIC_VIDEO_FEED_SELECT,
  getPublicVideos,
  searchVideos,
} from "./service";

describe("features/videos/service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches and normalizes ready public videos with metadata and channel info", async () => {
    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: "vid-1",
          title: "Building IoT on the farm",
          status: "ready",
          visibility: "public",
          description: "Solar sensor walk-through",
          category: "Hardware & IoT",
          language: "Kannada",
          tags: ["iot", "farm"],
          thumbnail_url: "https://cdn.example.com/thumb.jpg",
          created_at: "2026-11-20T10:00:00.000Z",
          view_count: 1420,
          channels: {
            channel_name: "Farm Lab",
            handle: "farmlab",
            avatar_url: "https://cdn.example.com/avatar.jpg",
          },
        },
      ],
      error: null,
    });

    const result = await getPublicVideos(10);

    expect(mockFrom).toHaveBeenCalledWith("videos");
    expect(mockSelect).toHaveBeenCalledWith(PUBLIC_VIDEO_FEED_SELECT);
    expect(mockEq).toHaveBeenCalledWith("status", "ready");
    expect(mockOrder).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(mockLimit).toHaveBeenCalledWith(10);
    expect(result.loadError).toBe(false);
    expect(result.videos).toHaveLength(1);
    expect(result.videos[0]).toMatchObject({
      id: "vid-1",
      title: "Building IoT on the farm",
      thumbnail_url: "https://cdn.example.com/thumb.jpg",
      view_count: 1420,
      category: "Hardware & IoT",
      language: "Kannada",
      tags: ["iot", "farm"],
    });
  });

  it("returns loadError=true when Supabase query fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockLimit.mockResolvedValueOnce({
      data: null,
      error: { message: "Connection refused" },
    });

    const result = await getPublicVideos();

    expect(result).toEqual({ videos: [], loadError: true });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("searches ready public videos by normalized title query", async () => {
    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: "vid-2",
          title: "Kannada Robotics",
          status: "ready",
          visibility: "public",
          description: null,
          category: "Technology",
          language: "Kannada",
          tags: null,
          thumbnail_url: null,
          created_at: "2026-11-21T10:00:00.000Z",
          view_count: 50,
          channels: null,
        },
      ],
      error: null,
    });

    const result = await searchVideos("  Kannada   Robotics ", { limit: 15 });

    expect(mockIlike).toHaveBeenCalledWith("title", "%Kannada Robotics%");
    expect(mockLimit).toHaveBeenCalledWith(15);
    expect(result.loadError).toBe(false);
    expect(result.videos[0]?.id).toBe("vid-2");
  });

  it("falls back to getPublicVideos when search query is blank", async () => {
    mockLimit.mockResolvedValueOnce({ data: [], error: null });

    await searchVideos("   ", { limit: 5 });

    expect(mockIlike).not.toHaveBeenCalled();
    expect(mockLimit).toHaveBeenCalledWith(5);
  });

  it("derives thumbnail_url from NEXT_PUBLIC_MEDIA_BASE_URL when thumbnail_url is null", async () => {
    vi.stubEnv("NEXT_PUBLIC_MEDIA_BASE_URL", "https://cdn.veyro.in/");
    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: "vid-3",
          title: "CDN Thumb",
          status: "ready",
          visibility: "public",
          thumbnail_url: null,
          thumbnail_storage_key: "thumbnails/p1/vid-3/t1.jpg",
          created_at: "2026-11-22T10:00:00.000Z",
          view_count: 0,
          channels: null,
        },
      ],
      error: null,
    });

    const result = await getPublicVideos(5);
    expect(result.videos[0]?.thumbnail_url).toBe(
      "https://cdn.veyro.in/thumbnails/p1/vid-3/t1.jpg",
    );
    vi.unstubAllEnvs();
  });

  it("falls back to signed B2 thumbnail URL when no CDN base URL is set", async () => {
    vi.stubEnv("NEXT_PUBLIC_MEDIA_BASE_URL", "");
    vi.stubEnv("B2_ENDPOINT", "https://s3.us-west-004.backblazeb2.com");
    vi.stubEnv("B2_REGION", "us-west-004");
    vi.stubEnv("B2_BUCKET_NAME", "veyro-bucket");
    vi.stubEnv("B2_KEY_ID", "kid");
    vi.stubEnv("B2_APPLICATION_KEY", "appkey");
    mockCreateThumbnailPlaybackUrl.mockResolvedValueOnce(
      "https://s3.us-west-004.backblazeb2.com/signed-thumb",
    );

    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: "vid-4",
          title: "Signed Thumb",
          status: "ready",
          visibility: "public",
          thumbnail_url: null,
          thumbnail_storage_key: "thumbnails/p1/vid-4/t2.png",
          created_at: "2026-11-22T10:00:00.000Z",
          view_count: 10,
          channels: null,
        },
      ],
      error: null,
    });

    const result = await getPublicVideos(5);
    expect(mockCreateThumbnailPlaybackUrl).toHaveBeenCalledWith(
      "thumbnails/p1/vid-4/t2.png",
    );
    expect(result.videos[0]?.thumbnail_url).toBe(
      "https://s3.us-west-004.backblazeb2.com/signed-thumb",
    );
    vi.unstubAllEnvs();
  });
});
