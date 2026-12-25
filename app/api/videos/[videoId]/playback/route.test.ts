import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockGetWatchPlaybackUrl } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetWatchPlaybackUrl: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: () => null,
  }),
}));

vi.mock("@/features/videos/service", () => ({
  getWatchPlaybackUrl: mockGetWatchPlaybackUrl,
}));

import { resetViewRateLimitsForTests } from "@/features/videos/rate-limit";
import { GET } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("GET /api/videos/[videoId]/playback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetViewRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
  });

  it("returns 404 for invalid UUID or missing video, 503 on error, and fresh URL on ok", async () => {
    const badRes = await GET(new Request("http://localhost/api/videos/bad/playback"), {
      params: Promise.resolve({ videoId: "bad" }),
    });
    expect(badRes.status).toBe(404);
    expect(badRes.headers.get("Cache-Control")).toBe("no-store");

    mockGetWatchPlaybackUrl.mockResolvedValueOnce({ status: "not_found" });
    const nfRes = await GET(
      new Request(`http://localhost/api/videos/${VALID_ID}/playback`),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(nfRes.status).toBe(404);

    mockGetWatchPlaybackUrl.mockResolvedValueOnce({ status: "error" });
    const errRes = await GET(
      new Request(`http://localhost/api/videos/${VALID_ID}/playback`),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(errRes.status).toBe(503);

    mockGetWatchPlaybackUrl.mockResolvedValueOnce({
      status: "ok",
      playbackUrl: "https://media.example/fresh.mp4",
    });
    const okRes = await GET(
      new Request(`http://localhost/api/videos/${VALID_ID}/playback`),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    await expect(okRes.json()).resolves.toEqual({
      playbackUrl: "https://media.example/fresh.mp4",
    });
  });
});
