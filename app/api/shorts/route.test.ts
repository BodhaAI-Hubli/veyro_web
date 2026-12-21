import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetPublicShorts } = vi.hoisted(() => ({
  mockGetPublicShorts: vi.fn(),
}));

vi.mock("@/features/videos/service", () => ({
  getPublicShorts: mockGetPublicShorts,
}));

import { GET } from "./route";

describe("GET /api/shorts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns no-store JSON with Shorts page params forwarded cleanly", async () => {
    mockGetPublicShorts.mockResolvedValueOnce({
      status: "ok",
      shorts: [],
      page: 2,
      pageSize: 20,
      hasMore: false,
      isSignedIn: false,
    });

    const res = await GET(
      new Request("http://localhost/api/shorts?page=2&limit=50"),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mockGetPublicShorts).toHaveBeenCalledWith({
      page: "2",
      pageSize: "50",
    });
  });
});
