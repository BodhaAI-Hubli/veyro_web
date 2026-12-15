import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockPublicRpc,
  mockCreateServerSupabaseClient,
  mockRevalidateTag,
  mockRevalidatePath,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockPublicRpc: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
  mockRevalidateTag: vi.fn(),
  mockRevalidatePath: vi.fn(),
}));

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidateTag: mockRevalidateTag,
  revalidatePath: mockRevalidatePath,
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: {
    from: vi.fn(),
    rpc: mockPublicRpc,
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

import { likeVideo, recordVideoView, unlikeVideo } from "./engagement";

const VIDEO_ID = "11111111-1111-4111-8111-111111111111";
const PROFILE_ID = "22222222-2222-4222-8222-222222222222";
const SESSION_ID = "b".repeat(64);
const VIEWER_HASH = "a".repeat(64);

describe("features/videos/engagement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: null });
  });

  it("rejects invalid UUID, session ID, or viewer hash in recordVideoView", async () => {
    expect(await recordVideoView("bad", SESSION_ID, VIEWER_HASH)).toEqual({
      status: "not_found",
    });
    expect(await recordVideoView(VIDEO_ID, "short", VIEWER_HASH)).toEqual({
      status: "error",
    });
    expect(await recordVideoView(VIDEO_ID, SESSION_ID, "bad-hash")).toEqual({
      status: "error",
    });
    expect(mockPublicRpc).not.toHaveBeenCalled();
  });

  it("calls record_video_view with public client for anonymous viewers and revalidates when counted", async () => {
    mockPublicRpc.mockResolvedValueOnce({
      data: [{ counted: true, new_view_count: "15" }],
      error: null,
    });

    const result = await recordVideoView(VIDEO_ID, SESSION_ID, VIEWER_HASH);

    expect(mockPublicRpc).toHaveBeenCalledWith("record_video_view", {
      p_video_id: VIDEO_ID,
      p_session_id: SESSION_ID,
      p_viewer_hash: VIEWER_HASH,
    });
    expect(result).toEqual({
      status: "ok",
      counted: true,
      newViewCount: 15,
    });
    expect(mockRevalidateTag).toHaveBeenCalledWith("public-videos", {
      expire: 0,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/watch/${VIDEO_ID}`);
  });

  it("uses Clerk-authenticated client when signed in and skips cache revalidation when not counted", async () => {
    mockAuth.mockResolvedValueOnce({ userId: "clerk_owner" });
    const serverRpc = vi.fn().mockResolvedValueOnce({
      data: [{ counted: false, new_view_count: 9 }],
      error: null,
    });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({ rpc: serverRpc });

    const result = await recordVideoView(VIDEO_ID, SESSION_ID, VIEWER_HASH);

    expect(serverRpc).toHaveBeenCalledWith("record_video_view", {
      p_video_id: VIDEO_ID,
      p_session_id: SESSION_ID,
      p_viewer_hash: VIEWER_HASH,
    });
    expect(result).toEqual({
      status: "ok",
      counted: false,
      newViewCount: 9,
    });
    expect(mockRevalidateTag).not.toHaveBeenCalled();
  });

  it("handles unauthenticated and missing-profile callers on likeVideo", async () => {
    expect(await likeVideo(VIDEO_ID)).toEqual({
      status: "unauthenticated",
      message: "Sign in to like videos.",
    });

    mockAuth.mockResolvedValueOnce({ userId: "clerk_new_user" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn(() => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      })),
    });

    expect(await likeVideo(VIDEO_ID)).toEqual({
      status: "no_profile",
      message: "Finish setting up your profile to like videos.",
    });
  });

  it("performs explicit RLS insert/delete for likes, handles 23505 & 42501 cleanly", async () => {
    mockAuth.mockResolvedValue({ userId: "clerk_viewer" });

    // 1. Duplicate 23505 on INSERT -> idempotent success
    let videoSelectCount = 0;
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROFILE_ID },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          videoSelectCount += 1;
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data:
                    videoSelectCount === 1
                      ? {
                          id: VIDEO_ID,
                          status: "ready",
                          visibility: "public",
                          like_count: 3,
                        }
                      : { like_count: 3 },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "likes") {
          return {
            insert: async () => ({
              error: { code: "23505", message: "duplicate key" },
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    expect(await likeVideo(VIDEO_ID)).toEqual({
      status: "ok",
      liked: true,
      likeCount: 3,
    });

    // 2. RLS 42501 on INSERT -> forbidden
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROFILE_ID },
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
                    status: "ready",
                    visibility: "public",
                    like_count: 3,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "likes") {
          return {
            insert: async () => ({
              error: { code: "42501", message: "rls denied" },
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    expect(await likeVideo(VIDEO_ID)).toEqual({
      status: "forbidden",
      message: "Cannot like this video.",
    });

    // 3. Explicit DELETE -> unliked cleanly
    let delVideoCount = 0;
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROFILE_ID },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          delVideoCount += 1;
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data:
                    delVideoCount === 1
                      ? {
                          id: VIDEO_ID,
                          status: "ready",
                          visibility: "public",
                          like_count: 3,
                        }
                      : { like_count: 2 },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "likes") {
          return {
            delete: () => ({
              eq: () => ({
                eq: async () => ({ error: null }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    expect(await unlikeVideo(VIDEO_ID)).toEqual({
      status: "ok",
      liked: false,
      likeCount: 2,
    });
    expect(mockRevalidateTag).toHaveBeenCalledWith(`video-${VIDEO_ID}`, {
      expire: 0,
    });
  });
});
