import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockLimit, mockIlike, mockSelect, mockFrom } = vi.hoisted(() => {
  const limit = vi.fn();
  const ilike = vi.fn(() => ({ limit }));
  const select = vi.fn(() => ({ limit, ilike }));
  const from = vi.fn(() => ({ select }));
  return {
    mockLimit: limit,
    mockIlike: ilike,
    mockSelect: select,
    mockFrom: from,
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

import { getPublicVideos, searchVideos } from "./service";

describe("features/videos/service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("fetches and normalizes public videos", async () => {
    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: "vid-1",
          title: "Building IoT on the farm",
          status: "ready",
          visibility: "public",
        },
      ],
      error: null,
    });

    const result = await getPublicVideos(10);

    expect(mockFrom).toHaveBeenCalledWith("videos");
    expect(mockSelect).toHaveBeenCalledWith("id, title, status, visibility");
    expect(mockLimit).toHaveBeenCalledWith(10);
    expect(result.loadError).toBe(false);
    expect(result.videos).toHaveLength(1);
    expect(result.videos[0]?.title).toBe("Building IoT on the farm");
    expect(result.videos[0]?.view_count).toBeNull();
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

  it("searches videos by normalized title query", async () => {
    mockLimit.mockResolvedValueOnce({
      data: [
        {
          id: "vid-2",
          title: "Kannada Robotics",
          status: "ready",
          visibility: "public",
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
});
