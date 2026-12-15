import { describe, expect, it } from "vitest";
import { checkCommentRateLimit, resetCommentRateLimitsForTests } from "./rate-limit";
import {
  MAX_COMMENT_LENGTH,
  MAX_COMMENT_PAGE_SIZE,
  clampCommentPage,
  clampCommentPageSize,
  validateCommentInput,
} from "./utils";

describe("comment validation & rate limits", () => {
  it("accepts valid plain-text comments and trims whitespace", () => {
    const res = validateCommentInput({ body: "  Great tutorial! Thanks.  " });
    expect(res).toEqual({ ok: true, body: "Great tutorial! Thanks." });

    const singleChar = validateCommentInput({ body: "W" });
    expect(singleChar).toEqual({ ok: true, body: "W" });

    const maxLen = validateCommentInput({ body: "abcd ".repeat(100).trim() });
    expect(maxLen.ok).toBe(true);
  });

  it("keeps spam rules generous for normal reactions like hahahaha", () => {
    expect(validateCommentInput({ body: "hahahaha" })).toEqual({
      ok: true,
      body: "hahahaha",
    });
    expect(validateCommentInput({ body: "Hahahaha so good!" }).ok).toBe(true);
    expect(validateCommentInput({ body: "lolololol" }).ok).toBe(true);
  });

  it("rejects empty, over-length, control chars, parent_id, and severe repeated-char spam", () => {
    expect(validateCommentInput(null).ok).toBe(false);
    expect(validateCommentInput({ body: "" }).ok).toBe(false);
    expect(validateCommentInput({ body: "   \n\t  " }).ok).toBe(false);
    expect(
      validateCommentInput({ body: "x".repeat(MAX_COMMENT_LENGTH + 1) }).ok,
    ).toBe(false);
    expect(validateCommentInput({ body: "hello\u0007world" }).ok).toBe(false);
    expect(
      validateCommentInput({
        body: "Reply attempt",
        parent_id: "11111111-1111-4111-8111-111111111111",
      }),
    ).toEqual({ ok: false, message: "Replies are not supported yet." });

    // 10+ identical consecutive chars
    expect(validateCommentInput({ body: "aaaaaaaaaa" }).ok).toBe(false);
    // <= 2 unique non-space chars over 15+ chars
    expect(validateCommentInput({ body: "abababababababab" }).ok).toBe(false);
  });

  it("clamps page and caps pageSize at 20", () => {
    expect(clampCommentPage(undefined)).toBe(1);
    expect(clampCommentPage("0")).toBe(1);
    expect(clampCommentPage("-5")).toBe(1);
    expect(clampCommentPage("3")).toBe(3);

    expect(clampCommentPageSize(undefined)).toBe(MAX_COMMENT_PAGE_SIZE);
    expect(clampCommentPageSize("0")).toBe(1);
    expect(clampCommentPageSize("999")).toBe(MAX_COMMENT_PAGE_SIZE);
    expect(clampCommentPageSize(12)).toBe(12);
  });

  it("enforces 5/min and 50/day comment rate limits per profile", () => {
    resetCommentRateLimitsForTests();
    const start = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      expect(checkCommentRateLimit("p1", start).allowed).toBe(true);
    }
    const sixth = checkCommentRateLimit("p1", start + 5_000);
    expect(sixth.allowed).toBe(false);

    // Advance by 61s across 9 more batches -> 50 total in the same day passes
    let t = start + 61_000;
    for (let batch = 0; batch < 9; batch += 1) {
      for (let i = 0; i < 5; i += 1) {
        expect(checkCommentRateLimit("p1", t).allowed).toBe(true);
      }
      t += 61_000;
    }

    // 51st comment in 24h is blocked by daily limit
    const overDay = checkCommentRateLimit("p1", t);
    expect(overDay.allowed).toBe(false);
    if (!overDay.allowed) {
      expect(overDay.message).toContain("50 per day");
    }
  });
});
