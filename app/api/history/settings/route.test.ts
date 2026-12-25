import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockSetWatchHistoryPaused } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockSetWatchHistoryPaused: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/features/videos/service", () => ({
  setWatchHistoryPaused: mockSetWatchHistoryPaused,
}));

import { resetViewRateLimitsForTests } from "@/features/videos/rate-limit";
import { PATCH } from "./route";

describe("PATCH /api/history/settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetViewRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
  });

  it("validates payload and updates watch_history_paused", async () => {
    const badRes = await PATCH(
      new Request("http://localhost/api/history/settings", {
        method: "PATCH",
        body: JSON.stringify({ paused: "yes" }),
      }),
    );
    expect(badRes.status).toBe(400);

    mockSetWatchHistoryPaused.mockResolvedValueOnce({
      status: "ok",
      paused: true,
    });
    const okRes = await PATCH(
      new Request("http://localhost/api/history/settings", {
        method: "PATCH",
        body: JSON.stringify({ paused: true }),
      }),
    );
    expect(okRes.status).toBe(200);
    await expect(okRes.json()).resolves.toEqual({ paused: true });
  });
});
