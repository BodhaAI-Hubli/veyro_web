import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockHeaders, mockGetShortPlaybackUrl } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockHeaders: vi.fn(),
  mockGetShortPlaybackUrl: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("next/headers", () => ({
  headers: mockHeaders,
}));

vi.mock("@/features/videos/service", () => ({
  getShortPlaybackUrl: mockGetShortPlaybackUrl,
}));

import { resetViewRateLimitsForTests } from "@/features/videos/rate-limit";
import { GET } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("GET /api/shorts/[videoId]/playback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetViewRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: null });
    mockHeaders.mockResolvedValue({ get: () => "203.0.113.10" });
  });

  it("rejects invalid UUIDs and private/draft/deleted Shorts with 404 and no-store", async () => {
    const invalidRes = await GET(
      new Request("http://localhost/api/shorts/invalid/playback"),
      { params: Promise.resolve({ videoId: "invalid" }) },
    );
    expect(invalidRes.status).toBe(404);
    expect(invalidRes.headers.get("Cache-Control")).toBe("no-store");

    mockGetShortPlaybackUrl.mockResolvedValueOnce({ status: "not_found" });
    const privateOrDraftRes = await GET(
      new Request(`http://localhost/api/shorts/${VALID_ID}/playback`),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(privateOrDraftRes.status).toBe(404);
    expect(privateOrDraftRes.headers.get("Cache-Control")).toBe("no-store");

    mockGetShortPlaybackUrl.mockResolvedValueOnce({ status: "error" });
    const errorRes = await GET(
      new Request(`http://localhost/api/shorts/${VALID_ID}/playback`),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(errorRes.status).toBe(503);
    expect(errorRes.headers.get("Cache-Control")).toBe("no-store");
    await expect(errorRes.json()).resolves.toEqual({
      error: "Could not refresh playback URL.",
    });
  });

  it("returns fresh signed playback URL for ready public Shorts and enforces rate limiting", async () => {
    mockGetShortPlaybackUrl.mockResolvedValue({
      status: "ok",
      playbackUrl: "https://b2.example/fresh-short.mp4",
    });

    const okRes = await GET(
      new Request(`http://localhost/api/shorts/${VALID_ID}/playback`),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    await expect(okRes.json()).resolves.toEqual({
      playbackUrl: "https://b2.example/fresh-short.mp4",
    });

    for (let i = 0; i < 29; i += 1) {
      await GET(new Request(`http://localhost/api/shorts/${VALID_ID}/playback`), {
        params: Promise.resolve({ videoId: VALID_ID }),
      });
    }

    const limitedRes = await GET(
      new Request(`http://localhost/api/shorts/${VALID_ID}/playback`),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(limitedRes.status).toBe(429);
  });
});
