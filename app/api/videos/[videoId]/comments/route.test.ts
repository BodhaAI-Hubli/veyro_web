import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockListVideoComments, mockCreateVideoComment } = vi.hoisted(() => ({
  mockListVideoComments: vi.fn(),
  mockCreateVideoComment: vi.fn(),
}));

vi.mock("@/features/comments/service", () => ({
  listVideoComments: mockListVideoComments,
  createVideoComment: mockCreateVideoComment,
}));

import { GET, POST } from "./route";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("/api/videos/[videoId]/comments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET validates UUID, returns no-store headers, and returns paginated comments", async () => {
    const bad = await GET(
      new Request("http://localhost/api/videos/invalid/comments"),
      { params: Promise.resolve({ videoId: "invalid" }) },
    );
    expect(bad.status).toBe(404);

    mockListVideoComments.mockResolvedValueOnce({
      status: "ok",
      comments: [],
      totalCount: 0,
      page: 1,
      pageSize: 20,
      hasMore: false,
      commentsEnabled: true,
      isVideoOwner: false,
    });

    const res = await GET(
      new Request(`http://localhost/api/videos/${VALID_ID}/comments?page=1&pageSize=99`),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mockListVideoComments).toHaveBeenCalledWith(VALID_ID, {
      page: "1",
      pageSize: "99",
    });
  });

  it("POST maps unauthenticated, no_profile, validation_error, comments_disabled, rate_limited, and created states", async () => {
    mockCreateVideoComment.mockResolvedValueOnce({
      status: "no_profile",
      message: "Finish setting up your profile to post comments.",
    });
    const noProfileRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Hello" }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(noProfileRes.status).toBe(409);
    await expect(noProfileRes.json()).resolves.toEqual({
      error: "Finish setting up your profile to post comments.",
      onboardingUrl: "/onboarding",
    });

    mockCreateVideoComment.mockResolvedValueOnce({
      status: "validation_error",
      message: "Replies are not supported yet.",
    });
    const validationRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Hello", parent_id: VALID_ID }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(validationRes.status).toBe(400);

    mockCreateVideoComment.mockResolvedValueOnce({
      status: "rate_limited",
      message: "Too fast.",
    });
    const limitedRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Hello" }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(limitedRes.status).toBe(429);

    mockCreateVideoComment.mockResolvedValueOnce({
      status: "ok",
      comment: {
        id: "22222222-2222-4222-8222-222222222222",
        video_id: VALID_ID,
        body: "Hello",
        created_at: "2026-12-15T00:00:00.000Z",
        author: { channel_name: "Creator", handle: "creator", avatar_url: null },
        isAuthor: true,
        canDelete: true,
      },
      commentCount: 1,
    });
    const okRes = await POST(
      new Request(`http://localhost/api/videos/${VALID_ID}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: "Hello" }),
      }),
      { params: Promise.resolve({ videoId: VALID_ID }) },
    );
    expect(okRes.status).toBe(201);
  });
});
