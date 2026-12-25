import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockCreateServerSupabaseClient,
  mockRevalidateTag,
  mockRevalidatePath,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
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
  publicSupabase: { from: vi.fn() },
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

import {
  clearAllWatchHistory,
  getLikedVideos,
  getSavedVideos,
  getWatchHistory,
  recordWatchProgress,
  saveVideo,
  setWatchHistoryPaused,
} from "./library";

const VIDEO_ID = "11111111-1111-4111-8111-111111111111";
const PROFILE_ID = "22222222-2222-4222-8222-222222222222";

describe("features/videos/library", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: null });
  });

  it("returns unauthenticated when signed out across saved, liked, and history", async () => {
    expect((await getSavedVideos()).status).toBe("unauthenticated");
    expect((await getLikedVideos()).status).toBe("unauthenticated");
    expect((await getWatchHistory()).status).toBe("unauthenticated");
    expect((await saveVideo(VIDEO_ID)).status).toBe("unauthenticated");
  });

  it("treats 23505 as saved and maps 500-video cap trigger error to cap_reached", async () => {
    mockAuth.mockResolvedValue({ userId: "clerk_viewer" });

    const makeSaveSupabase = (insertError: { code: string; message: string } | null) => ({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROFILE_ID, watch_history_paused: false },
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
                    profile_id: "other-profile",
                    status: "ready",
                    visibility: "public",
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "saved_videos") {
          return {
            insert: async () => ({ error: insertError }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      makeSaveSupabase({ code: "23505", message: "duplicate key" }),
    );
    expect(await saveVideo(VIDEO_ID)).toEqual({ status: "ok", saved: true });

    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      makeSaveSupabase({
        code: "P0001",
        message: "Saved videos limit of 500 reached",
      }),
    );
    expect(await saveVideo(VIDEO_ID)).toEqual({
      status: "cap_reached",
      message: "Watch later is full (500 videos max). Remove one to save more.",
    });
  });

  it("handles paused history, 95% reset, progress clamping, and pause setting updates", async () => {
    mockAuth.mockResolvedValue({ userId: "clerk_viewer" });
    const rpcMock = vi
      .fn()
      .mockResolvedValueOnce({
        data: [{ status: "paused", progress_seconds: 0 }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [{ status: "completed", progress_seconds: 0 }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: [{ status: "recorded", progress_seconds: 86400 }],
        error: null,
      });

    const updateMaybeSingle = vi.fn().mockResolvedValueOnce({
      data: { id: PROFILE_ID, watch_history_paused: true },
      error: null,
    });

    mockCreateServerSupabaseClient.mockResolvedValue({
      rpc: rpcMock,
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: PROFILE_ID, watch_history_paused: false },
                  error: null,
                }),
              }),
            }),
            update: () => ({
              eq: () => ({
                select: () => ({
                  maybeSingle: updateMaybeSingle,
                }),
              }),
            }),
          };
        }
        if (table === "watch_history") {
          return {
            delete: () => ({
              eq: async () => ({ error: null }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    expect(await recordWatchProgress(VIDEO_ID, 42, 120)).toEqual({
      status: "paused",
      progressSeconds: 0,
    });
    expect(mockRevalidatePath).not.toHaveBeenCalledWith("/history");

    expect(await recordWatchProgress(VIDEO_ID, 114, 120)).toEqual({
      status: "completed",
      progressSeconds: 0,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/history");

    expect(await recordWatchProgress(VIDEO_ID, 150_000, 200_000)).toEqual({
      status: "recorded",
      progressSeconds: 86_400,
    });
    expect(rpcMock).toHaveBeenLastCalledWith("record_watch_progress", {
      p_video_id: VIDEO_ID,
      p_progress: 86_400,
      p_duration: 86_400,
    });

    expect(await setWatchHistoryPaused(true)).toEqual({
      status: "ok",
      paused: true,
    });
    expect(await clearAllWatchHistory()).toEqual({ status: "ok" });
  });
});
