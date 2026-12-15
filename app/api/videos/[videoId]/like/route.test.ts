import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockLikeVideo, mockUnlikeVideo } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockLikeVideo: vi.fn(),
  mockUnlikeVideo: vi.fn(),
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
  likeVideo: mockLikeVideo,
  unlikeVideo: mockUnlikeVideo,
}));

import { resetViewRateLimitsForTests } from "@/features/videos/rate-limit";
import { DELETE, POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("/api/videos/[videoId]/like", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetViewRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
  });

  it("returns 404 on invalid UUID and 401 when signed out", async () => {
    const badRes = await POST(
      new Request("http://localhost/api/videos/invalid/like", { method: "POST" }),
      { params: Promise.resolve({ videoId: "invalid" }) },
    );
    expect(badRes.status).toBe(404);

    mockAuth.mockResolvedValueOnce({ userId: null });
    const unauthPost = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(unauthPost.status).toBe(401);

    mockAuth.mockResolvedValueOnce({ userId: null });
    const unauthDelete = await DELETE(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(unauthDelete.status).toBe(401);
  });

  it("maps no_profile to 409 with /onboarding link and forbidden RLS 42501 to 409", async () => {
    mockLikeVideo.mockResolvedValueOnce({
      status: "no_profile",
      message: "Finish setting up your profile to like videos.",
    });

    const noProfileRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(noProfileRes.status).toBe(409);
    await expect(noProfileRes.json()).resolves.toEqual({
      error: "Finish setting up your profile to like videos.",
      onboardingUrl: "/onboarding",
    });

    mockLikeVideo.mockResolvedValueOnce({
      status: "forbidden",
      message: "Cannot like this video.",
    });

    const forbiddenRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(forbiddenRes.status).toBe(409);
  });

  it("handles POST/DELETE likes cleanly and enforces rate limits", async () => {
    mockLikeVideo.mockResolvedValue({
      status: "ok",
      liked: true,
      likeCount: 5,
    });
    mockUnlikeVideo.mockResolvedValue({
      status: "ok",
      liked: false,
      likeCount: 4,
    });

    const postRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(postRes.status).toBe(200);
    await expect(postRes.json()).resolves.toEqual({ liked: true, likeCount: 5 });

    const delRes = await DELETE(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(delRes.status).toBe(200);
    await expect(delRes.json()).resolves.toEqual({ liked: false, likeCount: 4 });

    for (let i = 0; i < 28; i += 1) {
      const next = await POST(
        new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
          method: "POST",
        }),
        { params: Promise.resolve({ videoId: VALID_ID }) },
      );
      expect(next.status).toBe(200);
    }

    const throttled = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/like`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(throttled.status).toBe(429);
  });
});
