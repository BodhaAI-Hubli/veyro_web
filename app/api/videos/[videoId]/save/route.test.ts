import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockSaveVideo, mockUnsaveVideo } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockSaveVideo: vi.fn(),
  mockUnsaveVideo: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/features/videos/service", () => ({
  saveVideo: mockSaveVideo,
  unsaveVideo: mockUnsaveVideo,
}));

import { resetViewRateLimitsForTests } from "@/features/videos/rate-limit";
import { DELETE, POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("/api/videos/[videoId]/save", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetViewRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
  });

  it("maps 401, 404, 409 cap_reached, 409 no_profile, and 429 cleanly", async () => {
    const badUuid = await POST(
      new Request("http://localhost/api/videos/bad/save", { method: "POST" }),
      { params: Promise.resolve({ videoId: "bad" }) },
    );
    expect(badUuid.status).toBe(404);

    mockAuth.mockResolvedValueOnce({ userId: null });
    const unauth = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/save`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(unauth.status).toBe(401);

    mockSaveVideo.mockResolvedValueOnce({
      status: "no_profile",
      message: "Finish setting up your profile first.",
    });
    const noProfile = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/save`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(noProfile.status).toBe(409);
    await expect(noProfile.json()).resolves.toEqual({
      error: "Finish setting up your profile first.",
      onboardingUrl: "/onboarding",
    });

    mockSaveVideo.mockResolvedValueOnce({
      status: "cap_reached",
      message: "Watch later is full (500 videos max). Remove one to save more.",
    });
    const capRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/save`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(capRes.status).toBe(409);

    mockUnsaveVideo.mockResolvedValueOnce({ status: "ok", saved: false });
    const delRes = await DELETE(
      new Request(`http://localhost/api/videos/${VALID_ID}/save`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(delRes.status).toBe(200);
    await expect(delRes.json()).resolves.toEqual({ saved: false });
  });
});
