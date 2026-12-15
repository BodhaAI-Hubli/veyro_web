import { describe, expect, it } from "vitest";
import { checkReportRateLimit, resetReportRateLimitsForTests } from "./rate-limit";
import { MAX_REPORT_NOTE_LENGTH, validateReportInput } from "./utils";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("report validation & rate limits", () => {
  it("validates valid video and comment report payloads", () => {
    expect(
      validateReportInput({
        targetType: "VIDEO",
        targetId: ` ${VALID_ID} `,
        reason: "SPAM",
        note: "  Promotional scam link  ",
      }),
    ).toEqual({
      ok: true,
      data: {
        targetType: "video",
        targetId: VALID_ID,
        reason: "spam",
        note: "Promotional scam link",
      },
    });

    expect(
      validateReportInput({
        targetType: "comment",
        targetId: VALID_ID,
        reason: "harassment",
      }),
    ).toEqual({
      ok: true,
      data: {
        targetType: "comment",
        targetId: VALID_ID,
        reason: "harassment",
        note: "",
      },
    });
  });

  it("rejects invalid target types, invalid UUIDs, unsupported reasons, and notes over 500 chars", () => {
    expect(
      validateReportInput({
        targetType: "channel",
        targetId: VALID_ID,
        reason: "spam",
      }).ok,
    ).toBe(false);

    expect(
      validateReportInput({
        targetType: "video",
        targetId: "not-a-uuid",
        reason: "spam",
      }).ok,
    ).toBe(false);

    expect(
      validateReportInput({
        targetType: "video",
        targetId: VALID_ID,
        reason: "dislike",
      }).ok,
    ).toBe(false);

    expect(
      validateReportInput({
        targetType: "comment",
        targetId: VALID_ID,
        reason: "other",
        note: "x".repeat(MAX_REPORT_NOTE_LENGTH + 1),
      }).ok,
    ).toBe(false);
  });

  it("enforces 10 reports per day per user", () => {
    resetReportRateLimitsForTests();
    const now = 1_700_000_000_000;

    for (let i = 0; i < 10; i += 1) {
      expect(checkReportRateLimit("clerk_user_1", now + i * 1_000).allowed).toBe(
        true,
      );
    }

    const eleventh = checkReportRateLimit("clerk_user_1", now + 20_000);
    expect(eleventh.allowed).toBe(false);
    if (!eleventh.allowed) {
      expect(eleventh.message).toContain("10 per day");
    }

    // Separate user is unaffected
    expect(checkReportRateLimit("clerk_user_2", now + 20_000).allowed).toBe(true);
  });
});
