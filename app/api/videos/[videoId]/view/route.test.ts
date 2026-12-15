import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockCookiesGet, mockHeadersGet, mockRecordVideoView } = vi.hoisted(
  () => ({
    mockCookiesGet: vi.fn(),
    mockHeadersGet: vi.fn(),
    mockRecordVideoView: vi.fn(),
  }),
);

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

import { resetViewRateLimitsForTests } from "@/features/videos/rate-limit";
import { POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("POST /api/videos/[videoId]/view", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    resetViewRateLimitsForTests();
    vi.stubEnv("VIEW_HASH_SECRET", "test-view-hash-secret");
    mockCookiesGet.mockReturnValue(undefined);
    mockHeadersGet.mockImplementation((name: string) =>
      name === "x-forwarded-for" ? "203.0.113.5" : null,
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 404 for invalid UUID", async () => {
    const res = await POST(
      new Request("http://localhost/api/videos/not-a-uuid/view", {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: "not-a-uuid" }) },
    );
    expect(res.status).toBe(404);
    expect(mockRecordVideoView).not.toHaveBeenCalled();
  });

  it("fails closed in production when VIEW_HASH_SECRET is missing", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VIEW_HASH_SECRET", "");
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );

    expect(res.status).toBe(500);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(mockRecordVideoView).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("issues HttpOnly SameSite=Lax 1-year cookie and passes daily session_id & non-IP viewer_hash", async () => {
    mockRecordVideoView.mockResolvedValueOnce({
      status: "ok",
      counted: true,
      newViewCount: 11,
    });

    const res = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    await expect(res.json()).resolves.toEqual({
      counted: true,
      newViewCount: 11,
    });

    const [, sessionId, viewerHash] = mockRecordVideoView.mock.calls[0] ?? [];
    expect(sessionId).toMatch(/^[0-9a-f]{64}$/);
    expect(viewerHash).toMatch(/^[0-9a-f]{64}$/);
    expect(viewerHash).not.toContain("203.0.113.5");
    expect(sessionId).not.toBe(viewerHash);

    const cookieHeader = res.headers.get("set-cookie");
    expect(cookieHeader).toContain("veyro_vid=");
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=lax");
    expect(cookieHeader).toContain("Max-Age=31536000");
  });

  it("enforces per-cookie and per-IP-hash rate limits", async () => {
    mockCookiesGet.mockReturnValue({ value: "stable-cookie-token-123456" });
    mockRecordVideoView.mockResolvedValue({
      status: "ok",
      counted: false,
      newViewCount: 11,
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

    // 4th call from same cookie hits cookie per-video limit (3 / 10min)
    const throttledCookie = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
        method: "POST",
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(throttledCookie.status).toBe(429);

    // Rotating cookie from same IP uses the 5th IP slot (200), then 6th hits IP limit (429)
    mockCookiesGet.mockReturnValue({ value: "fresh-cookie-token-a123456" });
    expect(
      (
        await POST(
          new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
            method: "POST",
          }),
          { params: Promise.resolve({ videoId: VALID_ID }) },
        )
      ).status,
    ).toBe(200);

    expect(
      (
        await POST(
          new Request(`http://localhost/api/videos/${VALID_ID}/view`, {
            method: "POST",
          }),
          { params: Promise.resolve({ videoId: VALID_ID }) },
        )
      ).status,
    ).toBe(429);
  });
});
