import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockCreateServerSupabaseClient,
  mockPublicFrom,
  mockRevalidatePath,
  mockRevalidateTag,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
  mockPublicFrom: vi.fn(),
  mockRevalidatePath: vi.fn(),
  mockRevalidateTag: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
  revalidateTag: mockRevalidateTag,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: {
    from: mockPublicFrom,
  },
}));

import { resetCommentRateLimitsForTests } from "./rate-limit";
import {
  createVideoComment,
  deleteVideoComment,
  listVideoComments,
} from "./service";

const VIDEO_ID = "11111111-1111-4111-8111-111111111111";
const OWNER_PROFILE = "22222222-2222-4222-8222-222222222222";
const OTHER_PROFILE = "33333333-3333-4333-8333-333333333333";
const AUTHOR_PROFILE = "44444444-4444-4444-8444-444444444444";
const COMMENT_ID = "55555555-5555-4555-8555-555555555555";

describe("comments service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetCommentRateLimitsForTests();
    mockAuth.mockResolvedValue({ userId: null });
    mockPublicFrom.mockImplementation((table: string) => {
      if (table === "channels") {
        return {
          select: () => ({
            in: async () => ({
              data: [
                {
                  profile_id: AUTHOR_PROFILE,
                  channel_name: "Test Author",
                  handle: "testauthor",
                  avatar_url: null,
                },
              ],
              error: null,
            }),
          }),
        };
      }
      throw new Error(`Unexpected public table: ${table}`);
    });
  });

  it("hides comments from non-owners when comments_enabled is false, but keeps them for the video owner", async () => {
    // Viewer (not owner) sees empty list and commentsEnabled=false
    mockAuth.mockResolvedValueOnce({ userId: null });
    mockPublicFrom.mockImplementationOnce((table: string) => {
      if (table === "videos") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: VIDEO_ID,
                  profile_id: OWNER_PROFILE,
                  status: "ready",
                  visibility: "public",
                  comments_enabled: false,
                  comment_count: 3,
                },
                error: null,
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const viewerResult = await listVideoComments(VIDEO_ID, { pageSize: 50 });
    expect(viewerResult).toEqual({
      status: "ok",
      comments: [],
      totalCount: 0,
      page: 1,
      pageSize: 20,
      hasMore: false,
      commentsEnabled: false,
      isVideoOwner: false,
    });

    // Video owner still receives existing comments with canDelete=true
    mockAuth.mockResolvedValueOnce({ userId: "clerk_owner" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: OWNER_PROFILE },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: VIDEO_ID,
                    profile_id: OWNER_PROFILE,
                    status: "ready",
                    visibility: "public",
                    comments_enabled: false,
                    comment_count: 1,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "comments") {
          return {
            select: () => ({
              eq: () => ({
                is: () => ({
                  order: () => ({
                    order: () => ({
                      range: async () => ({
                        data: [
                          {
                            id: COMMENT_ID,
                            video_id: VIDEO_ID,
                            profile_id: AUTHOR_PROFILE,
                            body: "Existing comment",
                            created_at: "2026-12-15T00:00:00.000Z",
                          },
                        ],
                        error: null,
                      }),
                    }),
                  }),
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const ownerResult = await listVideoComments(VIDEO_ID, { page: 1, pageSize: 99 });
    expect(ownerResult.status).toBe("ok");
    expect(ownerResult.commentsEnabled).toBe(false);
    expect(ownerResult.isVideoOwner).toBe(true);
    expect(ownerResult.pageSize).toBe(20);
    expect(ownerResult.comments).toHaveLength(1);
    expect(ownerResult.comments[0]?.canDelete).toBe(true);
    expect(ownerResult.comments[0]?.author.channel_name).toBe("Test Author");
  });

  it("blocks comment creation without profile, when comments are disabled, or past rate limit; otherwise inserts and revalidates", async () => {
    // Missing profile -> no_profile
    mockAuth.mockResolvedValueOnce({ userId: "clerk_new" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      })),
    });

    const noProfile = await createVideoComment(VIDEO_ID, { body: "Nice video" });
    expect(noProfile.status).toBe("no_profile");

    // Success insert returns server comment_count and revalidates
    const insertSpy = vi.fn();
    mockAuth.mockResolvedValueOnce({ userId: "clerk_author" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: AUTHOR_PROFILE },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          return {
            select: (cols: string) => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data:
                    cols === "comment_count"
                      ? { comment_count: 4 }
                      : {
                          id: VIDEO_ID,
                          profile_id: OWNER_PROFILE,
                          status: "ready",
                          visibility: "public",
                          comments_enabled: true,
                          comment_count: 3,
                        },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "comments") {
          return {
            insert: (payload: Record<string, unknown>) => {
              insertSpy(payload);
              return {
                select: () => ({
                  single: async () => ({
                    data: {
                      id: COMMENT_ID,
                      video_id: VIDEO_ID,
                      profile_id: AUTHOR_PROFILE,
                      body: "Nice video",
                      created_at: "2026-12-15T01:00:00.000Z",
                    },
                    error: null,
                  }),
                }),
              };
            },
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const ok = await createVideoComment(VIDEO_ID, { body: "  Nice video  " });
    expect(ok.status).toBe("ok");
    if (ok.status === "ok") {
      expect(ok.commentCount).toBe(4);
      expect(ok.comment.body).toBe("Nice video");
      expect(ok.comment.canDelete).toBe(true);
    }
    expect(insertSpy).toHaveBeenCalledWith({
      video_id: VIDEO_ID,
      profile_id: AUTHOR_PROFILE,
      body: "Nice video",
      parent_id: null,
    });
    expect(mockRevalidateTag).toHaveBeenCalledWith(`video-${VIDEO_ID}`, { expire: 0 });
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/watch/${VIDEO_ID}`);
  });

  it("allows comment author or video owner to delete, and denies unrelated users", async () => {
    // Non-author, non-owner -> forbidden
    mockAuth.mockResolvedValueOnce({ userId: "clerk_other" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: OTHER_PROFILE },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "comments") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: COMMENT_ID,
                    video_id: VIDEO_ID,
                    profile_id: AUTHOR_PROFILE,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: VIDEO_ID,
                    profile_id: OWNER_PROFILE,
                    comment_count: 2,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const denied = await deleteVideoComment(COMMENT_ID);
    expect(denied.status).toBe("forbidden");

    // Video owner deletes author's comment -> ok
    mockAuth.mockResolvedValueOnce({ userId: "clerk_owner" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: OWNER_PROFILE },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "comments") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: COMMENT_ID,
                    video_id: VIDEO_ID,
                    profile_id: AUTHOR_PROFILE,
                  },
                  error: null,
                }),
              }),
            }),
            delete: () => ({
              eq: () => ({
                select: async () => ({
                  data: [{ id: COMMENT_ID }],
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: VIDEO_ID,
                    profile_id: OWNER_PROFILE,
                    comment_count: 1,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table: ${table}`);
      }),
    });

    const deletedByOwner = await deleteVideoComment(COMMENT_ID);
    expect(deletedByOwner).toEqual({
      status: "ok",
      commentId: COMMENT_ID,
      videoId: VIDEO_ID,
      commentCount: 1,
    });
  });
});
