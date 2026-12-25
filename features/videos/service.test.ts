import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockLimit,
  mockOrder,
  mockIlike,
  mockEq,
  mockSecondEq,
  mockThirdEq,
  mockIn,
  mockMaybeSingle,
  mockSelect,
  mockFrom,
  mockServerMaybeSingle,
  mockServerEq,
  mockServerSelect,
  mockServerFrom,
  mockCreateThumbnailPlaybackUrl,
  mockCreateVideoPlaybackUrl,
} = vi.hoisted(() => {
  const auth = vi.fn();

  const limit = vi.fn();
  const order = vi.fn(() => ({ limit }));
  const ilike = vi.fn(() => ({ order }));
  const maybeSingle = vi.fn();
  const inFn = vi.fn(() => ({ maybeSingle }));
  const thirdEq = vi.fn(() => ({ ilike, order, in: inFn, maybeSingle }));
  const secondEq = vi.fn(() => ({
    eq: thirdEq,
    ilike,
    order,
    in: inFn,
    maybeSingle,
  }));
  const eq = vi.fn(() => ({ eq: secondEq, maybeSingle }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));

  const serverMaybeSingle = vi.fn();
  const serverEq = vi.fn(() => ({ maybeSingle: serverMaybeSingle }));
  const serverSelect = vi.fn(() => ({ eq: serverEq }));
  const serverFrom = vi.fn(() => ({ select: serverSelect }));

  const createThumbnailPlaybackUrl = vi.fn();
  const createVideoPlaybackUrl = vi.fn();

  return {
    mockAuth: auth,
    mockLimit: limit,
    mockOrder: order,
    mockIlike: ilike,
    mockMaybeSingle: maybeSingle,
    mockIn: inFn,
    mockEq: eq,
    mockSecondEq: secondEq,
    mockThirdEq: thirdEq,
    mockSelect: select,
    mockFrom: from,
    mockServerMaybeSingle: serverMaybeSingle,
    mockServerEq: serverEq,
    mockServerSelect: serverSelect,
    mockServerFrom: serverFrom,
    mockCreateThumbnailPlaybackUrl: createThumbnailPlaybackUrl,
    mockCreateVideoPlaybackUrl: createVideoPlaybackUrl,
  };
});

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: {
    from: mockFrom,
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(async () => ({
    from: mockServerFrom,
  })),
}));

vi.mock("@/lib/b2", () => ({
  createThumbnailPlaybackUrl: mockCreateThumbnailPlaybackUrl,
  createVideoPlaybackUrl: mockCreateVideoPlaybackUrl,
}));

import {
  PUBLIC_VIDEO_FEED_SELECT,
  getPublicShortsShelf,
  getPublicVideos,
  getPublicWatchMetadata,
  getThirtyDaysCutoffIso,
  getVideoById,
  searchVideos,
} from "./service";

const VALID_VIDEO_ID = "11111111-1111-4111-8111-111111111111";

describe("features/videos/service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: null });
    vi.unstubAllEnvs();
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
    expect(mockSecondEq).toHaveBeenCalledWith("visibility", "public");
    expect(mockThirdEq).toHaveBeenCalledWith("is_short", false);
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
  });

  it("rejects invalid UUIDs in getVideoById and getPublicWatchMetadata", async () => {
    expect(await getVideoById("bad-id")).toEqual({ status: "not_found" });
    expect(await getPublicWatchMetadata("bad-id")).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("loads ready unlisted video with signed playback URL and excludes current video from related list", async () => {
    vi.stubEnv("B2_ENDPOINT", "https://s3.us-west-004.backblazeb2.com");
    vi.stubEnv("B2_REGION", "us-west-004");
    vi.stubEnv("B2_BUCKET_NAME", "veyro-bucket");
    vi.stubEnv("B2_KEY_ID", "kid");
    vi.stubEnv("B2_APPLICATION_KEY", "appkey");
    mockCreateVideoPlaybackUrl.mockResolvedValueOnce(
      "https://b2.example.com/signed-video.mp4",
    );

    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: VALID_VIDEO_ID,
        profile_id: "prof-1",
        channel_id: "ch-1",
        title: "Unlisted Demo",
        description: "Direct link only",
        category: "Technology",
        language: "English",
        tags: ["demo"],
        status: "ready",
        visibility: "unlisted",
        storage_key: "videos/prof-1/file-1",
        thumbnail_url: "https://cdn.example.com/poster.jpg",
        created_at: "2026-11-25T10:00:00.000Z",
        view_count: 12,
        channels: {
          channel_name: "Demo Channel",
          handle: "demochannel",
          avatar_url: null,
        },
      },
      error: null,
    });

    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: VALID_VIDEO_ID,
          title: "Unlisted Demo",
          status: "ready",
          visibility: "public",
        },
        {
          id: "22222222-2222-4222-8222-222222222222",
          title: "Other Public Video",
          status: "ready",
          visibility: "public",
        },
      ],
      error: null,
    });

    const result = await getVideoById(VALID_VIDEO_ID);

    expect(result.status).toBe("ready");
    if (result.status === "ready") {
      expect(result.video.playback_url).toBe(
        "https://b2.example.com/signed-video.mp4",
      );
      expect(result.relatedVideos.map((v) => v.id)).toEqual([
        "22222222-2222-4222-8222-222222222222",
      ]);
    }
  });

  it("blocks private videos for anonymous or non-owner callers and allows owners", async () => {
    const privateRow = {
      id: VALID_VIDEO_ID,
      profile_id: "owner-prof",
      channel_id: "ch-1",
      title: "Private Draft Review",
      status: "ready",
      visibility: "private",
      storage_key: "videos/owner-prof/file-1",
      thumbnail_url: null,
      created_at: "2026-11-25T10:00:00.000Z",
      view_count: 0,
      channels: null,
    };

    // Anonymous caller
    mockMaybeSingle.mockResolvedValueOnce({ data: privateRow, error: null });
    expect(await getVideoById(VALID_VIDEO_ID)).toEqual({ status: "not_found" });

    // Non-owner signed-in caller
    mockAuth.mockResolvedValueOnce({ userId: "clerk_other" });
    mockServerMaybeSingle
      .mockResolvedValueOnce({ data: { id: "other-prof" }, error: null })
      .mockResolvedValueOnce({ data: privateRow, error: null });
    expect(await getVideoById(VALID_VIDEO_ID)).toEqual({ status: "not_found" });

    // Owner signed-in caller -> allowed
    vi.stubEnv("B2_ENDPOINT", "https://s3.us-west-004.backblazeb2.com");
    vi.stubEnv("B2_REGION", "us-west-004");
    vi.stubEnv("B2_BUCKET_NAME", "veyro-bucket");
    vi.stubEnv("B2_KEY_ID", "kid");
    vi.stubEnv("B2_APPLICATION_KEY", "appkey");
    mockCreateVideoPlaybackUrl.mockResolvedValueOnce(
      "https://b2.example.com/private-signed.mp4",
    );
    mockAuth.mockResolvedValueOnce({ userId: "clerk_owner" });
    mockServerMaybeSingle
      .mockResolvedValueOnce({ data: { id: "owner-prof" }, error: null })
      .mockResolvedValueOnce({ data: privateRow, error: null });
    mockLimit.mockResolvedValueOnce({ data: [], error: null });

    const ownerResult = await getVideoById(VALID_VIDEO_ID);
    expect(ownerResult.status).toBe("ready");
    expect(mockServerEq).toHaveBeenCalledWith("clerk_user_id", "clerk_owner");
    expect(mockServerSelect).toHaveBeenCalled();
  });

  it("blocks draft/non-ready videos even for their owner and returns playback_error if signing fails", async () => {
    mockAuth.mockResolvedValueOnce({ userId: "clerk_owner" });
    mockServerMaybeSingle
      .mockResolvedValueOnce({ data: { id: "owner-prof" }, error: null })
      .mockResolvedValueOnce({
        data: {
          id: VALID_VIDEO_ID,
          profile_id: "owner-prof",
          channel_id: "ch-1",
          title: "Still Draft",
          status: "draft",
          visibility: "public",
          storage_key: "videos/owner-prof/file-1",
        },
        error: null,
      });

    expect(await getVideoById(VALID_VIDEO_ID)).toEqual({ status: "not_found" });

    // Signing failure on ready public video -> returns playback_error state
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("B2_ENDPOINT", "https://s3.us-west-004.backblazeb2.com");
    vi.stubEnv("B2_REGION", "us-west-004");
    vi.stubEnv("B2_BUCKET_NAME", "veyro-bucket");
    vi.stubEnv("B2_KEY_ID", "kid");
    vi.stubEnv("B2_APPLICATION_KEY", "appkey");
    mockCreateVideoPlaybackUrl.mockRejectedValueOnce(new Error("B2 timeout"));

    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: VALID_VIDEO_ID,
        profile_id: "owner-prof",
        channel_id: "ch-1",
        title: "Ready Video",
        status: "ready",
        visibility: "public",
        storage_key: "videos/owner-prof/file-1",
        created_at: "2026-11-25T10:00:00.000Z",
        view_count: 5,
        channels: null,
      },
      error: null,
    });
    mockLimit.mockResolvedValueOnce({ data: [], error: null });

    const playbackErrorResult = await getVideoById(VALID_VIDEO_ID);
    expect(playbackErrorResult.status).toBe("playback_error");
    errorSpy.mockRestore();
  });

  it("loads public/unlisted watch metadata cleanly while filtering status=ready", async () => {
    const metaMaybeSingle = vi.fn().mockResolvedValueOnce({
      data: {
        id: VALID_VIDEO_ID,
        title: "OG Video Title",
        description: "OG Description",
        thumbnail_url: "https://cdn.example.com/og.jpg",
        visibility: "public",
      },
      error: null,
    });
    mockIn.mockImplementationOnce(() => ({ maybeSingle: metaMaybeSingle }));

    const meta = await getPublicWatchMetadata(VALID_VIDEO_ID);
    expect(meta?.title).toBe("OG Video Title");
    expect(mockIn).toHaveBeenCalledWith("visibility", ["public", "unlisted"]);

    mockLimit.mockResolvedValueOnce({ data: [], error: null });
    const shelf = await getPublicShortsShelf(8);
    expect(shelf.loadError).toBe(false);
    expect(mockThirdEq).toHaveBeenCalledWith("is_short", true);
  });

  it("computes a cached UTC-midnight 30-day cutoff ISO string", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-25T14:22:10.000Z"));
      const cutoff = await getThirtyDaysCutoffIso();
      expect(cutoff).toBe("2026-11-25T00:00:00.000Z");
    } finally {
      vi.useRealTimers();
    }
  });
});
