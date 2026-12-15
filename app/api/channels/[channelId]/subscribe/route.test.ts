import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockSubscribeToChannel, mockUnsubscribeFromChannel } =
  vi.hoisted(() => ({
    mockAuth: vi.fn(),
    mockSubscribeToChannel: vi.fn(),
    mockUnsubscribeFromChannel: vi.fn(),
  }));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/features/channels/subscriptions", () => ({
  subscribeToChannel: mockSubscribeToChannel,
  unsubscribeFromChannel: mockUnsubscribeFromChannel,
}));

import { resetSubscriptionRateLimitsForTests } from "@/features/channels/rate-limit";
import { DELETE, POST } from "./route";

const VALID_CHANNEL_ID = "11111111-1111-4111-8111-111111111111";

describe("/api/channels/[channelId]/subscribe", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetSubscriptionRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
  });

  it("returns 404 for invalid UUID and 401 when signed out", async () => {
    const badRes = await POST(
      new Request("http://localhost/api/channels/bad/subscribe", { method: "POST" }),
      { params: Promise.resolve({ channelId: "bad" }) },
    );
    expect(badRes.status).toBe(404);

    mockAuth.mockResolvedValueOnce({ userId: null });
    const unauthPost = await POST(
      new Request(`http://localhost/api/channels/${VALID_CHANNEL_ID}/subscribe`, {
        method: "POST",
      }),
      { params: Promise.resolve({ channelId: VALID_CHANNEL_ID }) },
    );
    expect(unauthPost.status).toBe(401);

    mockAuth.mockResolvedValueOnce({ userId: null });
    const unauthDel = await DELETE(
      new Request(`http://localhost/api/channels/${VALID_CHANNEL_ID}/subscribe`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ channelId: VALID_CHANNEL_ID }) },
    );
    expect(unauthDel.status).toBe(401);
  });

  it("maps self-subscribe to 400 and no_public_videos RLS error to 409", async () => {
    mockSubscribeToChannel.mockResolvedValueOnce({
      status: "self_subscribe",
      message: "You cannot subscribe to your own channel.",
    });

    const selfRes = await POST(
      new Request(`http://localhost/api/channels/${VALID_CHANNEL_ID}/subscribe`, {
        method: "POST",
      }),
      { params: Promise.resolve({ channelId: VALID_CHANNEL_ID }) },
    );
    expect(selfRes.status).toBe(400);

    mockSubscribeToChannel.mockResolvedValueOnce({
      status: "no_public_videos",
      message: "This channel has no public videos yet",
    });

    const rlsRes = await POST(
      new Request(`http://localhost/api/channels/${VALID_CHANNEL_ID}/subscribe`, {
        method: "POST",
      }),
      { params: Promise.resolve({ channelId: VALID_CHANNEL_ID }) },
    );
    expect(rlsRes.status).toBe(409);
    await expect(rlsRes.json()).resolves.toEqual({
      error: "This channel has no public videos yet",
    });
  });

  it("enforces 10/min rate limit across subscribe and unsubscribe", async () => {
    mockSubscribeToChannel.mockResolvedValue({
      status: "ok",
      subscribed: true,
      subscriberCount: 5,
    });
    mockUnsubscribeFromChannel.mockResolvedValue({
      status: "ok",
      subscribed: false,
      subscriberCount: 4,
    });

    for (let i = 0; i < 5; i += 1) {
      const subRes = await POST(
        new Request(`http://localhost/api/channels/${VALID_CHANNEL_ID}/subscribe`, {
          method: "POST",
        }),
        { params: Promise.resolve({ channelId: VALID_CHANNEL_ID }) },
      );
      expect(subRes.status).toBe(200);

      const unsubRes = await DELETE(
        new Request(`http://localhost/api/channels/${VALID_CHANNEL_ID}/subscribe`, {
          method: "DELETE",
        }),
        { params: Promise.resolve({ channelId: VALID_CHANNEL_ID }) },
      );
      expect(unsubRes.status).toBe(200);
    }

    const throttled = await POST(
      new Request(`http://localhost/api/channels/${VALID_CHANNEL_ID}/subscribe`, {
        method: "POST",
      }),
      { params: Promise.resolve({ channelId: VALID_CHANNEL_ID }) },
    );
    expect(throttled.status).toBe(429);
  });
});
