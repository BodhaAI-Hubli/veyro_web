import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockDeleteVideoComment } = vi.hoisted(() => ({
  mockDeleteVideoComment: vi.fn(),
}));

vi.mock("@/features/comments/service", () => ({
  deleteVideoComment: mockDeleteVideoComment,
}));

import { DELETE } from "./route";

const COMMENT_ID = "11111111-1111-4111-8111-111111111111";
const VIDEO_ID = "22222222-2222-4222-8222-222222222222";

describe("/api/comments/[commentId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates commentId and maps delete responses", async () => {
    const invalidRes = await DELETE(
      new Request("http://localhost/api/comments/invalid", { method: "DELETE" }),
      { params: Promise.resolve({ commentId: "invalid" }) },
    );
    expect(invalidRes.status).toBe(404);

    mockDeleteVideoComment.mockResolvedValueOnce({
      status: "forbidden",
      message: "You do not have permission to delete this comment.",
    });
    const forbiddenRes = await DELETE(
      new Request(`http://localhost/api/comments/${COMMENT_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ commentId: COMMENT_ID }) },
    );
    expect(forbiddenRes.status).toBe(403);

    mockDeleteVideoComment.mockResolvedValueOnce({
      status: "ok",
      commentId: COMMENT_ID,
      videoId: VIDEO_ID,
      commentCount: 0,
    });
    const okRes = await DELETE(
      new Request(`http://localhost/api/comments/${COMMENT_ID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ commentId: COMMENT_ID }) },
    );
    expect(okRes.status).toBe(200);
    await expect(okRes.json()).resolves.toEqual({
      deleted: true,
      commentId: COMMENT_ID,
      videoId: VIDEO_ID,
      commentCount: 0,
    });
  });
});
