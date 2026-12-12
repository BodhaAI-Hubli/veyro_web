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

import { recordVideoView, toggleVideoLike } from "./service";

const VIDEO_ID = "11111111-1111-4111-8111-111111111111";
const VALID_HASH = "a".repeat(64);

describe("video engagement services (views & likes)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: null });
  });

  it("rejects invalid UUIDs and invalid signed-out viewer hashes on recordVideoView", async () => {
    expect(await recordVideoView("not-a-uuid", VALID_HASH)).toEqual({
      status: "not_found",
    });

    expect(await recordVideoView(VIDEO_ID, "too-short")).toEqual({
      status: "error",
    });
    expect(mockPublicRpc).not.toHaveBeenCalled();
  });

  it("records signed-out views via publicSupabase RPC and revalidates only when counted", async () => {
    mockPublicRpc.mockResolvedValueOnce({
      data: [{ counted: true, view_count: "101" }],
      error: null,
    });

    const result = await recordVideoView(VIDEO_ID, VALID_HASH);

    expect(mockPublicRpc).toHaveBeenCalledWith("record_video_view", {
      p_video_id: VIDEO_ID,
      p_viewer_hash: VALID_HASH,
    });
    expect(result).toEqual({
      status: "ok",
      counted: true,
      viewCount: 101,
    });
    expect(mockRevalidateTag).toHaveBeenCalledWith("public-videos", {
      expire: 0,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/");
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/watch/${VIDEO_ID}`);
  });

  it("records signed-in views via server Supabase client without revalidating on non-counted views", async () => {
    mockAuth.mockResolvedValueOnce({ userId: "clerk_owner" });
    const serverRpc = vi.fn().mockResolvedValueOnce({
      data: [{ counted: false, view_count: 42 }],
      error: null,
    });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({ rpc: serverRpc });

    const result = await recordVideoView(VIDEO_ID, null);

    expect(serverRpc).toHaveBeenCalledWith("record_video_view", {
      p_video_id: VIDEO_ID,
      p_viewer_hash: "",
    });
    expect(result).toEqual({
      status: "ok",
      counted: false,
      viewCount: 42,
    });
    expect(mockRevalidateTag).not.toHaveBeenCalled();
  });

  it("blocks unauthenticated like toggles and maps signed-in toggleVideoLike results", async () => {
    const unauth = await toggleVideoLike(VIDEO_ID);
    expect(unauth.status).toBe("unauthenticated");

    mockAuth.mockResolvedValueOnce({ userId: "clerk_viewer" });
    const serverRpc = vi
      .fn()
      .mockResolvedValueOnce({
        data: [{ liked: true, like_count: 8 }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: { code: "P0002", message: "Video unavailable" },
      });
    mockCreateServerSupabaseClient.mockResolvedValue({ rpc: serverRpc });

    const likedResult = await toggleVideoLike(VIDEO_ID);
    expect(likedResult).toEqual({
      status: "ok",
      liked: true,
      likeCount: 8,
    });
    expect(mockRevalidateTag).toHaveBeenCalledWith(`video-${VIDEO_ID}`, {
      expire: 0,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/watch/${VIDEO_ID}`);

    mockAuth.mockResolvedValueOnce({ userId: "clerk_viewer" });
    const missingResult = await toggleVideoLike(VIDEO_ID);
    expect(missingResult.status).toBe("not_found");
  });
});
