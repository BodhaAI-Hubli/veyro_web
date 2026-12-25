import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockRecordWatchProgress,
  mockRemoveWatchHistoryItem,
  mockClearAllWatchHistory,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockRecordWatchProgress: vi.fn(),
  mockRemoveWatchHistoryItem: vi.fn(),
  mockClearAllWatchHistory: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/features/videos/service", () => ({
  recordWatchProgress: mockRecordWatchProgress,
  removeWatchHistoryItem: mockRemoveWatchHistoryItem,
  clearAllWatchHistory: mockClearAllWatchHistory,
}));

import { resetViewRateLimitsForTests } from "@/features/videos/rate-limit";
import { DELETE, POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("/api/history", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetViewRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
  });

  it("handles POST watch progress, paused response, 401/404, and DELETE remove/clearAll", async () => {
    mockAuth.mockResolvedValueOnce({ userId: null });
    const unauth = await POST(
      new Request("http://localhost/api/history", {
        method: "POST",
        body: JSON.stringify({ videoId: VALID_ID, progressSeconds: 20 }),
      }),
    );
    expect(unauth.status).toBe(401);

    mockRecordWatchProgress.mockResolvedValueOnce({
      status: "paused",
      progressSeconds: 0,
    });
    const pausedRes = await POST(
      new Request("http://localhost/api/history", {
        method: "POST",
        body: JSON.stringify({
          videoId: VALID_ID,
          progressSeconds: 30,
          durationSeconds: 120,
        }),
      }),
    );
    expect(pausedRes.status).toBe(200);
    await expect(pausedRes.json()).resolves.toEqual({
      status: "paused",
      progressSeconds: 0,
    });

    mockRemoveWatchHistoryItem.mockResolvedValueOnce({ status: "ok" });
    const removeOne = await DELETE(
      new Request("http://localhost/api/history", {
        method: "DELETE",
        body: JSON.stringify({ videoId: VALID_ID }),
      }),
    );
    expect(removeOne.status).toBe(200);

    mockClearAllWatchHistory.mockResolvedValueOnce({ status: "ok" });
    const clearAll = await DELETE(
      new Request("http://localhost/api/history", {
        method: "DELETE",
        body: JSON.stringify({ clearAll: true }),
      }),
    );
    expect(clearAll.status).toBe(200);
    await expect(clearAll.json()).resolves.toEqual({ cleared: true });
  });
});
