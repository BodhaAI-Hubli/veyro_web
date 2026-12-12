import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockToggleVideoLike } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockToggleVideoLike: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("next/headers", () => ({
  headers: async () => ({
    get: () => null,
  }),
}));

vi.mock("@/features/videos/engagement", () => ({
  toggleVideoLike: mockToggleVideoLike,
}));

import { resetRateLimitsForTests } from "@/features/videos/rate-limit";
import { POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("POST /api/videos/[videoId]/like", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: null });
  });

  it("returns 404 for invalid UUID and 401 when signed out", async () => {
    const badRes = await POST(
      new Request("http://localhost/api/videos/invalid/like", { method: "POST" }),
      { params: Promise.resolve({ videoId: "invalid" }) },
    );
    expect(badRes.status).toBe(404);

    const unauthRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(unauthRes.status).toBe(401);
    expect(mockToggleVideoLike).not.toHaveBeenCalled();
  });

  it("returns toggle result for signed-in users and rate limits rapid spam", async () => {
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
    mockToggleVideoLike.mockResolvedValue({
      status: "ok",
      liked: true,
      likeCount: 12,
    });

    const okRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(okRes.status).toBe(200);
    await expect(okRes.json()).resolves.toEqual({ liked: true, likeCount: 12 });

    // Exhaust remaining 29 slots of 30/min limit
    for (let i = 0; i < 29; i += 1) {
      const nextRes = await POST(
        new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
          method: "POST",
        }),
        { params: Promise.resolve({ videoId: VALID_ID }) },
      );
      expect(nextRes.status).toBe(200);
    }

    const throttledRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(throttledRes.status).toBe(429);
  });
});
