import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockCreateServerSupabaseClient } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

import { resetReportRateLimitsForTests } from "./rate-limit";
import { submitContentReport } from "./service";

const VIDEO_ID = "11111111-1111-4111-8111-111111111111";

describe("reports service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetReportRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: "clerk_reporter" });
  });

  it("requires authentication and valid input before calling RPC", async () => {
    const bad = await submitContentReport({
      targetType: "video",
      targetId: "bad",
      reason: "spam",
    });
    expect(bad.status).toBe("bad_request");

    mockAuth.mockResolvedValueOnce({ userId: null });
    const unauth = await submitContentReport({
      targetType: "video",
      targetId: VIDEO_ID,
      reason: "spam",
    });
    expect(unauth.status).toBe("unauthenticated");
    expect(mockCreateServerSupabaseClient).not.toHaveBeenCalled();
  });

  it("maps submit_report SQLSTATE codes (42501, 22023, P0002, 23505)", async () => {
    const mockRpc = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValue({ rpc: mockRpc });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "Profile required" },
    });
    expect(
      await submitContentReport({
        targetType: "video",
        targetId: VIDEO_ID,
        reason: "spam",
      }),
    ).toMatchObject({ status: "no_profile" });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "22023", message: "You cannot report your own content." },
    });
    expect(
      await submitContentReport({
        targetType: "video",
        targetId: VIDEO_ID,
        reason: "spam",
      }),
    ).toEqual({
      status: "bad_request",
      message: "You cannot report your own content.",
    });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0002", message: "Target not found" },
    });
    expect(
      await submitContentReport({
        targetType: "video",
        targetId: VIDEO_ID,
        reason: "violence",
      }),
    ).toMatchObject({ status: "not_found" });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "23505", message: "duplicate key value" },
    });
    expect(
      await submitContentReport({
        targetType: "video",
        targetId: VIDEO_ID,
        reason: "hate",
      }),
    ).toEqual({
      status: "duplicate",
      message: "You have already reported this content.",
    });
  });

  it("submits valid reports and enforces 10/day rate limit", async () => {
    const mockRpc = vi.fn(async () => ({
      data: "99999999-9999-4999-8999-999999999999",
      error: null,
    }));
    mockCreateServerSupabaseClient.mockResolvedValue({ rpc: mockRpc });

    for (let i = 0; i < 10; i += 1) {
      const ok = await submitContentReport({
        targetType: "comment",
        targetId: VIDEO_ID,
        reason: "copyright",
        note: "  Re-upload without license  ",
      });
      expect(ok).toEqual({
        status: "ok",
        reportId: "99999999-9999-4999-8999-999999999999",
      });
    }

    expect(mockRpc).toHaveBeenCalledWith("submit_report", {
      p_target_type: "comment",
      p_target_id: VIDEO_ID,
      p_reason: "copyright",
      p_note: "Re-upload without license",
    });

    const limited = await submitContentReport({
      targetType: "comment",
      targetId: VIDEO_ID,
      reason: "spam",
    });
    expect(limited.status).toBe("rate_limited");
  });
});
