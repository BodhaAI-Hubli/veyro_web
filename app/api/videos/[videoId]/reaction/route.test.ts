import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockSetVideoReaction } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockSetVideoReaction: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/features/videos/service", () => ({
  setVideoReaction: mockSetVideoReaction,
}));

import { resetViewRateLimitsForTests } from "@/features/videos/rate-limit";
import { DELETE, POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("/api/videos/[videoId]/reaction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetViewRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
  });

  it("validates UUID, auth, payload, and missing-profile onboarding redirect", async () => {
    const badUuid = await POST(
      new Request("http://localhost/api/videos/bad/reaction", {
        method: "POST",
        body: JSON.stringify({ value: -1 }),
      }),
      { params: Promise.resolve({ videoId: "bad" }) },
    );
    expect(badUuid.status).toBe(404);

    mockAuth.mockResolvedValueOnce({ userId: null });
    const unauth = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/reaction`, {
        method: "POST",
        body: JSON.stringify({ value: -1 }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(unauth.status).toBe(401);

    const badValue = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/reaction`, {
        method: "POST",
        body: JSON.stringify({ value: 2 }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(badValue.status).toBe(400);

    mockSetVideoReaction.mockResolvedValueOnce({
      status: "no_profile",
      message: "Finish setting up your profile to react to videos.",
    });
    const noProfile = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/reaction`, {
        method: "POST",
        body: JSON.stringify({ value: -1 }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(noProfile.status).toBe(409);
    await expect(noProfile.json()).resolves.toEqual({
      error: "Finish setting up your profile to react to videos.",
      onboardingUrl: "/onboarding",
    });
  });

  it("returns reaction & likeCount with no dislikeCount field, handles DELETE, and enforces rate limit", async () => {
    mockSetVideoReaction.mockResolvedValue({
      status: "ok",
      reaction: -1,
      likeCount: 7,
    });

    const res = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/reaction`, {
        method: "POST",
        body: JSON.stringify({ value: -1 }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(body).toEqual({ reaction: -1, likeCount: 7 });
    expect("dislikeCount" in body).toBe(false);

    mockSetVideoReaction.mockResolvedValueOnce({
      status: "ok",
      reaction: 0,
      likeCount: 7,
    });
    const delRes = await DELETE(
      new Request(`http://localhost/api/videos/${VALID_ID}/reaction`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(delRes.status).toBe(200);
    await expect(delRes.json()).resolves.toEqual({ reaction: 0, likeCount: 7 });

    // Exhaust 30/min shared reaction limit (2 used above)
    for (let i = 0; i < 28; i += 1) {
      const okRes = await POST(
        new Request(`http://localhost/api/videos/${VALID_ID}/reaction`, {
          method: "POST",
          body: JSON.stringify({ value: 1 }),
        }),
        { params: Promise.resolve({ videoId: VALID_ID }) },
      );
      expect(okRes.status).toBe(200);
    }

    const limitedRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/reaction`, {
        method: "POST",
        body: JSON.stringify({ value: -1 }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(limitedRes.status).toBe(429);
  });
});
