import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockMaybeSingle,
  mockLimit,
  mockOrder,
  mockThirdEq,
  mockSecondEq,
  mockEq,
  mockSelect,
  mockFrom,
} = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const limit = vi.fn();
  const order = vi.fn(() => ({ limit }));
  const thirdEq = vi.fn(() => ({ order }));
  const secondEq = vi.fn(() => ({ eq: thirdEq }));
  const eq = vi.fn(() => ({ maybeSingle, eq: secondEq }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));

  return {
    mockMaybeSingle: maybeSingle,
    mockLimit: limit,
    mockOrder: order,
    mockThirdEq: thirdEq,
    mockSecondEq: secondEq,
    mockEq: eq,
    mockSelect: select,
    mockFrom: from,
  };
});

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: {
    from: mockFrom,
  },
}));

vi.mock("@/features/videos/service", async () => {
  return {
    PUBLIC_VIDEO_FEED_SELECT:
      "id, title, status, visibility, description, category, language, tags, thumbnail_url, thumbnail_storage_key, created_at, view_count, like_count, channels(channel_name, handle, avatar_url)",
    hydrateFeedRows: vi.fn(async (rows) => rows),
  };
});

import { getChannelByHandle, getChannelVideos } from "./service";

const VALID_CHANNEL_ID = "33333333-3333-4333-8333-333333333333";

describe("features/channels/service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null immediately for blank handles", async () => {
    const result = await getChannelByHandle("   ");
    expect(result).toBeNull();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("queries channels with normalized handle (stripping optional @ and URL encoding)", async () => {
    mockMaybeSingle.mockResolvedValueOnce({
      data: {
        id: VALID_CHANNEL_ID,
        profile_id: "pr-1",
        channel_name: "Veyro Lab",
        handle: "veyro.lab",
        description: null,
        avatar_url: null,
        banner_url: null,
        subscriber_count: 12,
      },
      error: null,
    });

    const result = await getChannelByHandle("%40Veyro.Lab ");

    expect(mockFrom).toHaveBeenCalledWith("channels");
    expect(mockSelect).toHaveBeenCalled();
    expect(mockEq).toHaveBeenCalledWith("handle", "veyro.lab");
    expect(result?.handle).toBe("veyro.lab");
  });

  it("returns empty videos without querying when channelId is not a valid UUID", async () => {
    const result = await getChannelVideos("not-a-uuid");
    expect(result).toEqual({ videos: [], loadError: false });
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("fetches only public ready videos for a channel ordered newest first", async () => {
    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: "vid-1",
          title: "Channel Video",
          status: "ready",
          visibility: "public",
        },
      ],
      error: null,
    });

    const result = await getChannelVideos(VALID_CHANNEL_ID, 12);

    expect(mockFrom).toHaveBeenCalledWith("videos");
    expect(mockEq).toHaveBeenCalledWith("channel_id", VALID_CHANNEL_ID);
    expect(mockSecondEq).toHaveBeenCalledWith("status", "ready");
    expect(mockThirdEq).toHaveBeenCalledWith("visibility", "public");
    expect(mockOrder).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(mockLimit).toHaveBeenCalledWith(12);
    expect(result.loadError).toBe(false);
    expect(result.videos).toHaveLength(1);
  });

  it("returns loadError=true when channel video lookup fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockLimit.mockResolvedValueOnce({
      data: null,
      error: { message: "DB error" },
    });

    const result = await getChannelVideos(VALID_CHANNEL_ID);
    expect(result).toEqual({ videos: [], loadError: true });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
