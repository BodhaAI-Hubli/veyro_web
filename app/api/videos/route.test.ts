import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetLatestPublicVideos } = vi.hoisted(() => ({
  mockGetLatestPublicVideos: vi.fn(),
}));

vi.mock("@/features/videos/service", () => ({
  getLatestPublicVideos: mockGetLatestPublicVideos,
}));

import { GET } from "./route";

describe("GET /api/videos", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("caps pageSize at 20 and returns latest videos with no-store header", async () => {
    mockGetLatestPublicVideos.mockResolvedValue({
      videos: [],
      page: 2,
      pageSize: 20,
      hasMore: true,
      loadError: false,
    });

    const response = await GET(
      new Request("https://veyro.test/api/videos?page=2&limit=50"),
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(mockGetLatestPublicVideos).toHaveBeenCalledWith({
      page: 2,
      pageSize: 20,
    });
    expect(body).toEqual({
      videos: [],
      page: 2,
      pageSize: 20,
      hasMore: true,
    });
  });

  it("returns 500 when feed loading fails", async () => {
    mockGetLatestPublicVideos.mockResolvedValue({
      videos: [],
      page: 1,
      pageSize: 20,
      hasMore: false,
      loadError: true,
    });

    const response = await GET(
      new Request("https://veyro.test/api/videos?page=1"),
    );

    expect(response.status).toBe(500);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
