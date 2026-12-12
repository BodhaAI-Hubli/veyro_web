import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockCookiesGet, mockHeadersGet, mockRecordVideoView } =
  vi.hoisted(() => ({
    mockAuth: vi.fn(),
    mockCookiesGet: vi.fn(),
    mockHeadersGet: vi.fn(),
    mockRecordVideoView: vi.fn(),
  }));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: mockCookiesGet,
  }),
  headers: async () => ({
    get: mockHeadersGet,
  }),
}));

vi.mock("@/features/videos/engagement", () => ({
  recordVideoView: mockRecordVideoView,
}));

import { resetRateLimitsForTests } from "@/features/videos/rate-limit";
import { POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("POST /api/videos/[videoId]/view", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: null });
    mockCookiesGet.mockReturnValue(undefined);
    mockHeadersGet.mockImplementation((name: string) =>
      name === "x-forwarded-for" ? "203.0.113.5" : null,
    );
  });

  it("returns 404 for an invalid UUID", async () => {
    const res = await POST(
      new Request("http://localhost/api/videos/bad-id/view", { method: "POST" }),
      { params: Promise.resolve({ videoId: "bad-id" }) },
    );

    expect(res.status).toBe(404);
    expect(mockRecordVideoView).not.toHaveBeenCalled();
  });

  it("issues an httpOnly cookie and passes only a 64-char SHA-256 hash (no raw IP) for signed-out viewers", async () => {
    mockRecordVideoView.mockResolvedValueOnce({
      status: "ok",
      counted: true,
      viewCount: 15,
    });

    const res = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ counted: true, viewCount: 15 });

    const [, passedHash] = mockRecordVideoView.mock.calls[0] ?? [];
    expect(passedHash).toMatch(/^[0-9a-f]{64}$/);
    expect(passedHash).not.toContain("203.0.113.5");

    const setCookieHeader = res.headers.get("set-cookie");
    expect(setCookieHeader).toContain("veyro_vid=");
    expect(setCookieHeader).toContain("HttpOnly");
  });

  it("reuses existing veyro_vid cookie cleanly without overwriting it", async () => {
    mockCookiesGet.mockReturnValue({ value: "existing-anon-token-123456" });
    mockRecordVideoView.mockResolvedValueOnce({
      status: "ok",
      counted: false,
      viewCount: 15,
    });

    const res = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("set-cookie")).toBeNull();
    const [, passedHash] = mockRecordVideoView.mock.calls[0] ?? [];
    expect(passedHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("enforces per-video rate limits to prevent view inflation", async () => {
    mockRecordVideoView.mockResolvedValue({
      status: "ok",
      counted: false,
      viewCount: 15,
    });

    for (let i = 0; i < 3; i += 1) {
      const okRes = await POST(
        new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
          method: "POST",
        }),
        { params: Promise.resolve({ videoId: VALID_ID }) },
      );
      expect(okRes.status).toBe(200);
    }

    const throttled = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(throttled.status).toBe(429);
  });
});
