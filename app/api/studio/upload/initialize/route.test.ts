import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockCreateServerSupabaseClient } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

vi.mock("@/lib/b2", () => ({
  MAX_VIDEO_SIZE: 100 * 1024 * 1024,
}));

import { POST } from "./route";

const PROFILE_ID = "11111111-1111-4111-8111-111111111111";
const CHANNEL_ID = "22222222-2222-4222-8222-222222222222";

function buildInitializeRequest(overrides: Record<string, unknown> = {}) {
  return new Request("http://localhost/api/studio/upload/initialize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "My Short Clip",
      description: "",
      category: "Music",
      language: "Kannada",
      audience: "not_made_for_kids",
      visibility: "public",
      tags: ["shorts"],
      originalFilename: "short.mp4",
      mimeType: "video/mp4",
      fileSizeBytes: 12 * 1024 * 1024,
      isShort: true,
      durationSeconds: 35,
      width: 720,
      height: 1280,
      ...overrides,
    }),
  });
}

describe("POST /api/studio/upload/initialize", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: "clerk_creator_1" });
  });

  it("rejects non-qualifying Shorts (over 50MB, >60s, null duration, or landscape)", async () => {
    const tooBig = await POST(
      buildInitializeRequest({ fileSizeBytes: 51 * 1024 * 1024 }),
    );
    expect(tooBig.status).toBe(400);

    const tooLong = await POST(buildInitializeRequest({ durationSeconds: 61 }));
    expect(tooLong.status).toBe(400);

    const missingDuration = await POST(
      buildInitializeRequest({ durationSeconds: null }),
    );
    expect(missingDuration.status).toBe(400);

    const landscape = await POST(
      buildInitializeRequest({ width: 1280, height: 720 }),
    );
    expect(landscape.status).toBe(400);
    expect(mockCreateServerSupabaseClient).not.toHaveBeenCalled();
  });

  it("enforces the shared 2 GB per-creator storage cap", async () => {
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
        if (table === "channels") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: CHANNEL_ID },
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
                neq: async () => ({
                  data: [
                    { file_size_bytes: 2 * 1024 * 1024 * 1024 - 5 * 1024 * 1024 },
                  ],
                  error: null,
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const overCap = await POST(
      buildInitializeRequest({ fileSizeBytes: 10 * 1024 * 1024 }),
    );
    expect(overCap.status).toBe(403);
  });

  it("creates Short drafts with server-verified columns and allows regular videos with null probe values", async () => {
    const insertPayloads: Array<Record<string, unknown>> = [];

    const createClient = () => ({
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
        if (table === "channels") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: CHANNEL_ID },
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
                neq: async () => ({ data: [], error: null }),
              }),
            }),
            insert: (payload: Record<string, unknown>) => {
              insertPayloads.push(payload);
              return {
                select: () => ({
                  single: async () => ({
                    data: {
                      id: "33333333-3333-4333-8333-333333333333",
                      title: payload.title,
                      status: "draft",
                      visibility: payload.visibility,
                      storage_key: payload.storage_key,
                    },
                    error: null,
                  }),
                }),
              };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    mockCreateServerSupabaseClient.mockResolvedValueOnce(createClient());
    const shortRes = await POST(buildInitializeRequest());
    expect(shortRes.status).toBe(201);
    expect(insertPayloads[0]).toMatchObject({
      is_short: true,
      duration_seconds: 35,
      width: 720,
      height: 1280,
      status: "draft",
    });

    mockCreateServerSupabaseClient.mockResolvedValueOnce(createClient());
    const regularNullProbeRes = await POST(
      buildInitializeRequest({
        isShort: false,
        fileSizeBytes: 80 * 1024 * 1024,
        durationSeconds: null,
        width: null,
        height: null,
      }),
    );
    expect(regularNullProbeRes.status).toBe(201);
    expect(insertPayloads[1]).toMatchObject({
      is_short: false,
      duration_seconds: null,
      width: null,
      height: null,
      status: "draft",
    });
  });
});
