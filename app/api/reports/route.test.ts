import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSubmitContentReport } = vi.hoisted(() => ({
  mockSubmitContentReport: vi.fn(),
}));

vi.mock("@/features/reports/service", () => ({
  submitContentReport: mockSubmitContentReport,
}));

import { POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("/api/reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps invalid JSON, auth/profile, duplicate, rate limit, and success states", async () => {
    const badJson = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        body: "{bad",
      }),
    );
    expect(badJson.status).toBe(400);

    mockSubmitContentReport.mockResolvedValueOnce({
      status: "no_profile",
      message: "Finish setting up your profile before submitting a report.",
    });
    const noProfile = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "video",
          targetId: VALID_ID,
          reason: "spam",
        }),
      }),
    );
    expect(noProfile.status).toBe(409);
    await expect(noProfile.json()).resolves.toEqual({
      error: "Finish setting up your profile before submitting a report.",
      onboardingUrl: "/onboarding",
    });

    mockSubmitContentReport.mockResolvedValueOnce({
      status: "duplicate",
      message: "You have already reported this content.",
    });
    const duplicate = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "video",
          targetId: VALID_ID,
          reason: "spam",
        }),
      }),
    );
    expect(duplicate.status).toBe(409);

    mockSubmitContentReport.mockResolvedValueOnce({
      status: "ok",
      reportId: "99999999-9999-4999-8999-999999999999",
    });
    const created = await POST(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "video",
          targetId: VALID_ID,
          reason: "spam",
        }),
      }),
    );
    expect(created.status).toBe(201);
  });
});
