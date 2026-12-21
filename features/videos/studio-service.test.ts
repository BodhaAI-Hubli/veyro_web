import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockCreateServerSupabaseClient,
  mockAbortVideoMultipartUpload,
  mockDeleteStorageObject,
  mockRevalidateTag,
  mockRevalidatePath,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
  mockAbortVideoMultipartUpload: vi.fn(),
  mockDeleteStorageObject: vi.fn(),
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

vi.mock("@/lib/b2", () => ({
  abortVideoMultipartUpload: mockAbortVideoMultipartUpload,
  deleteStorageObject: mockDeleteStorageObject,
  createThumbnailPlaybackUrl: vi.fn(),
  createVideoPlaybackUrl: vi.fn(),
}));

import {
  deleteVideo,
  getCreatorVideoById,
  getCreatorVideos,
  updateVideoDetails,
} from "./service";

const VIDEO_ID = "11111111-1111-4111-8111-111111111111";
const PROFILE_ID = "22222222-2222-4222-8222-222222222222";
const CHANNEL_ID = "33333333-3333-4333-8333-333333333333";

function stubB2Env() {
  vi.stubEnv("B2_ENDPOINT", "https://s3.us-west-004.backblazeb2.com");
  vi.stubEnv("B2_REGION", "us-west-004");
  vi.stubEnv("B2_BUCKET_NAME", "veyro-bucket");
  vi.stubEnv("B2_KEY_ID", "kid");
  vi.stubEnv("B2_APPLICATION_KEY", "appkey");
}

describe("Creator Studio service functions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    mockAuth.mockResolvedValue({ userId: "clerk_user_1" });
  });

  it("returns unauthenticated when Clerk session is missing", async () => {
    mockAuth.mockResolvedValueOnce({ userId: null });

    const listResult = await getCreatorVideos();
    expect(listResult.status).toBe("unauthenticated");

    mockAuth.mockResolvedValueOnce({ userId: null });
    const singleResult = await getCreatorVideoById(VIDEO_ID);
    expect(singleResult.status).toBe("unauthenticated");
  });

  it("computes creator quota excluding failed drafts and paginates results", async () => {
    const channelRow = {
      id: CHANNEL_ID,
      profile_id: PROFILE_ID,
      channel_name: "Veyro Dev",
      handle: "veyrodev",
      description: null,
      avatar_url: null,
      banner_url: null,
      subscriber_count: 10,
    };

    const statsRows = [
      { id: VIDEO_ID, status: "ready", file_size_bytes: 50_000_000 },
      { id: "44444444-4444-4444-8444-444444444444", status: "draft", file_size_bytes: 20_000_000 },
      { id: "55555555-5555-4555-8555-555555555555", status: "failed", file_size_bytes: 99_000_000 },
    ];

    const pageRows = [
      {
        id: VIDEO_ID,
        profile_id: PROFILE_ID,
        channel_id: CHANNEL_ID,
        title: "Studio Video",
        description: "Desc",
        category: "Technology",
        language: "English",
        tags: ["veyro"],
        audience: "not_made_for_kids",
        visibility: "public",
        status: "ready",
        processing_error: null,
        thumbnail_url: null,
        thumbnail_storage_key: null,
        file_size_bytes: 50_000_000,
        view_count: 12,
        created_at: "2026-12-01T10:00:00.000Z",
        updated_at: null,
        channels: { channel_name: "Veyro Dev", handle: "veyrodev", avatar_url: null },
      },
    ];

    let videoQueryCall = 0;
    const supabaseMock = {
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: PROFILE_ID }, error: null }),
              }),
            }),
          };
        }
        if (table === "channels") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: channelRow, error: null }),
              }),
            }),
          };
        }
        if (table === "videos") {
          videoQueryCall += 1;
          if (videoQueryCall === 1) {
            return {
              select: () => ({
                eq: async () => ({ data: statsRows, error: null }),
              }),
            };
          }
          return {
            select: () => ({
              eq: () => ({
                order: () => ({
                  range: async () => ({ data: pageRows, error: null }),
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    };

    mockCreateServerSupabaseClient.mockResolvedValueOnce(supabaseMock);

    const result = await getCreatorVideos({ page: 1, pageSize: 12 });

    expect(result.status).toBe("ok");
    expect(result.usedBytes).toBe(70_000_000);
    expect(result.statusCounts).toEqual({
      total: 3,
      draft: 1,
      uploaded: 0,
      processing: 0,
      ready: 1,
      failed: 1,
    });
    expect(result.videos).toHaveLength(1);
    expect(result.videos[0]?.title).toBe("Studio Video");
  });

  it("updates only allowed metadata columns and revalidates caches", async () => {
    const updatePayloadSpy = vi.fn();

    const updatedRow = {
      id: VIDEO_ID,
      profile_id: PROFILE_ID,
      channel_id: CHANNEL_ID,
      title: "Updated Title",
      description: "Updated Description",
      category: "Education",
      language: "Kannada",
      tags: ["tutorial"],
      audience: "not_made_for_kids",
      visibility: "private",
      comments_enabled: true,
      status: "ready",
      processing_error: null,
      thumbnail_url: null,
      thumbnail_storage_key: null,
      file_size_bytes: 1000,
      view_count: 5,
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-02T10:00:00.000Z",
      channels: { channel_name: "Veyro Dev", handle: "veyrodev", avatar_url: null },
    };

    const supabaseMock = {
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: PROFILE_ID }, error: null }),
              }),
            }),
          };
        }
        if (table === "channels") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: CHANNEL_ID,
                    profile_id: PROFILE_ID,
                    channel_name: "Veyro Dev",
                    handle: "veyrodev",
                    description: null,
                    avatar_url: null,
                    banner_url: null,
                    subscriber_count: 0,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          return {
            update: (payload: Record<string, unknown>) => {
              updatePayloadSpy(payload);
              return {
                eq: () => ({
                  eq: () => ({
                    select: () => ({
                      maybeSingle: async () => ({ data: updatedRow, error: null }),
                    }),
                  }),
                }),
              };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    };

    mockCreateServerSupabaseClient.mockResolvedValueOnce(supabaseMock);

    const result = await updateVideoDetails(VIDEO_ID, {
      title: "Updated Title",
      description: "Updated Description",
      category: "Education",
      language: "Kannada",
      tags: ["tutorial"],
      audience: "not_made_for_kids",
      visibility: "private",
      status: "draft",
      thumbnail_url: "https://evil.example/thumb.jpg",
    });

    expect(result.status).toBe("ok");
    expect(updatePayloadSpy).toHaveBeenCalledTimes(1);
    const writtenPayload = updatePayloadSpy.mock.calls[0]?.[0] as Record<
      string,
      unknown
    >;
    expect(Object.keys(writtenPayload).sort()).toEqual([
      "audience",
      "category",
      "comments_enabled",
      "description",
      "language",
      "region",
      "tags",
      "title",
      "visibility",
    ]);
    expect(mockRevalidateTag).toHaveBeenCalledWith("public-videos", { expire: 0 });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/channel/veyrodev");
    expect(mockRevalidatePath).toHaveBeenCalledWith(`/watch/${VIDEO_ID}`);
  });

  it("saves whitespace-only description as empty string and missing tags as empty array", async () => {
    const updatePayloadSpy = vi.fn();

    const updatedRow = {
      id: VIDEO_ID,
      profile_id: PROFILE_ID,
      channel_id: CHANNEL_ID,
      title: "Clean Update",
      description: "",
      category: "Other",
      language: "English",
      tags: [],
      audience: "not_made_for_kids",
      visibility: "public",
      comments_enabled: true,
      status: "ready",
      processing_error: null,
      thumbnail_url: null,
      thumbnail_storage_key: null,
      file_size_bytes: 1000,
      view_count: 5,
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-02T10:00:00.000Z",
      channels: { channel_name: "Veyro Dev", handle: "veyrodev", avatar_url: null },
    };

    const supabaseMock = {
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: PROFILE_ID }, error: null }),
              }),
            }),
          };
        }
        if (table === "channels") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: CHANNEL_ID,
                    profile_id: PROFILE_ID,
                    channel_name: "Veyro Dev",
                    handle: "veyrodev",
                    description: null,
                    avatar_url: null,
                    banner_url: null,
                    subscriber_count: 0,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          return {
            update: (payload: Record<string, unknown>) => {
              updatePayloadSpy(payload);
              return {
                eq: () => ({
                  eq: () => ({
                    select: () => ({
                      maybeSingle: async () => ({ data: updatedRow, error: null }),
                    }),
                  }),
                }),
              };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    };

    mockCreateServerSupabaseClient.mockResolvedValueOnce(supabaseMock);

    const result = await updateVideoDetails(VIDEO_ID, {
      title: "Clean Update",
      description: "   \t\n ",
      category: "Other",
      language: "English",
      audience: "not_made_for_kids",
      visibility: "public",
    });

    expect(result.status).toBe("ok");
    if (result.status === "ok") {
      expect(result.video.description).toBe("");
      expect(result.video.tags).toEqual([]);
    }
    expect(updatePayloadSpy).toHaveBeenCalledWith({
      title: "Clean Update",
      description: "",
      category: "Other",
      language: "English",
      region: null,
      tags: [],
      audience: "not_made_for_kids",
      visibility: "public",
      comments_enabled: true,
    });
  });

  it("executes delete in order (abort -> rpc -> best-effort B2 cleanup) and succeeds even if B2 delete fails", async () => {
    stubB2Env();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const callOrder: string[] = [];

    mockAbortVideoMultipartUpload.mockImplementation(async () => {
      callOrder.push("abort");
    });

    const rpcMock = vi.fn(async (name: string) => {
      expect(name).toBe("delete_creator_video");
      callOrder.push("rpc");
      return { error: null };
    });

    mockDeleteStorageObject.mockImplementation(async (key: string) => {
      callOrder.push(`delete:${key}`);
      throw new Error("Simulated transient B2 failure");
    });

    const supabaseMock = {
      rpc: rpcMock,
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: PROFILE_ID }, error: null }),
              }),
            }),
          };
        }
        if (table === "channels") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: CHANNEL_ID,
                    profile_id: PROFILE_ID,
                    channel_name: "Veyro Dev",
                    handle: "veyrodev",
                    description: null,
                    avatar_url: null,
                    banner_url: null,
                    subscriber_count: 0,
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
                eq: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: VIDEO_ID,
                      channel_id: CHANNEL_ID,
                      storage_key: `videos/${PROFILE_ID}/vid.mp4`,
                      thumbnail_storage_key: `thumbnails/${PROFILE_ID}/${VIDEO_ID}/thumb.jpg`,
                      channels: { handle: "veyrodev" },
                    },
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        if (table === "video_upload_sessions") {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  eq: async () => ({
                    data: [
                      {
                        id: "sess-1",
                        b2_upload_id: "b2-upload-123",
                        status: "initiated",
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    };

    mockCreateServerSupabaseClient.mockResolvedValueOnce(supabaseMock);

    const result = await deleteVideo(VIDEO_ID);

    expect(result).toEqual({ status: "ok", videoId: VIDEO_ID });
    expect(callOrder).toEqual([
      "abort",
      "rpc",
      `delete:videos/${PROFILE_ID}/vid.mp4`,
      `delete:thumbnails/${PROFILE_ID}/${VIDEO_ID}/thumb.jpg`,
    ]);
    expect(mockRevalidateTag).toHaveBeenCalledWith("public-videos", { expire: 0 });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/studio/videos");
    warnSpy.mockRestore();
  });
});
