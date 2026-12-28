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
      showInShorts: true,
      durationSeconds: 35,
      width: 720,
      height: 1280,
      rightsConfirmed: true,
      ...overrides,
    }),
  });
}

function createDraftSupabaseMock(insertPayloads: Array<Record<string, unknown>>) {
  return {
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
  };
}

describe("POST /api/studio/upload/initialize", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: "clerk_creator_1" });
  });

  it("rejects forged showInShorts: true on landscape, 61s, 51MB, or null-duration files", async () => {
    const landscape = await POST(
      buildInitializeRequest({ showInShorts: true, width: 1280, height: 720 }),
    );
    expect(landscape.status).toBe(400);

    const tooLong = await POST(
      buildInitializeRequest({ showInShorts: true, durationSeconds: 61 }),
    );
    expect(tooLong.status).toBe(400);

    const tooBig = await POST(
      buildInitializeRequest({
        showInShorts: true,
        fileSizeBytes: 51 * 1024 * 1024,
      }),
    );
    expect(tooBig.status).toBe(400);

    const missingDuration = await POST(
      buildInitializeRequest({ showInShorts: true, durationSeconds: null }),
    );
    expect(missingDuration.status).toBe(400);

    expect(mockCreateServerSupabaseClient).not.toHaveBeenCalled();
  });

  it("requires rightsConfirmed === true and validates videos.area slug", async () => {
    const missingRights = await POST(
      buildInitializeRequest({ rightsConfirmed: undefined }),
    );
    expect(missingRights.status).toBe(400);

    const falseRights = await POST(
      buildInitializeRequest({ rightsConfirmed: false }),
    );
    expect(falseRights.status).toBe(400);

    const invalidArea = await POST(
      buildInitializeRequest({ area: "bengaluru-fake" }),
    );
    expect(invalidArea.status).toBe(400);

    expect(mockCreateServerSupabaseClient).not.toHaveBeenCalled();

    const insertPayloads: Array<Record<string, unknown>> = [];
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createDraftSupabaseMock(insertPayloads),
    );
    const validArea = await POST(
      buildInitializeRequest({ area: "vidyanagar", rightsConfirmed: true }),
    );
    expect(validArea.status).toBe(201);
    expect(insertPayloads[0]).toMatchObject({ area: "vidyanagar" });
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

  it("handles valid Short, creator opt-out, missing/non-boolean showInShorts, failed probe, and regular video with numbers", async () => {
    const insertPayloads: Array<Record<string, unknown>> = [];

    // 1. Valid Short
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createDraftSupabaseMock(insertPayloads),
    );
    const shortRes = await POST(buildInitializeRequest());
    expect(shortRes.status).toBe(201);
    expect(insertPayloads[0]).toMatchObject({
      is_short: true,
      duration_seconds: 35,
      width: 720,
      height: 1280,
      status: "draft",
    });

    // 2. Creator opt-out on qualifying vertical Short keeps metadata numbers but sets is_short: false
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createDraftSupabaseMock(insertPayloads),
    );
    const optOutRes = await POST(
      buildInitializeRequest({
        showInShorts: false,
        is_short: true, // ignored client spoof
        isShort: true, // ignored client spoof
      }),
    );
    expect(optOutRes.status).toBe(201);
    expect(insertPayloads[1]).toMatchObject({
      is_short: false,
      duration_seconds: 35,
      width: 720,
      height: 1280,
      status: "draft",
    });

    // 3. Missing showInShorts treated as false
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createDraftSupabaseMock(insertPayloads),
    );
    const missingToggleRes = await POST(
      buildInitializeRequest({ showInShorts: undefined }),
    );
    expect(missingToggleRes.status).toBe(201);
    expect(insertPayloads[2]).toMatchObject({
      is_short: false,
      duration_seconds: 35,
      width: 720,
      height: 1280,
    });

    // 4. Non-boolean showInShorts treated as false
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createDraftSupabaseMock(insertPayloads),
    );
    const nonBooleanToggleRes = await POST(
      buildInitializeRequest({ showInShorts: "yes" }),
    );
    expect(nonBooleanToggleRes.status).toBe(201);
    expect(insertPayloads[3]).toMatchObject({ is_short: false });

    // 5. Probe failure uploads as normal video with NULL numbers
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createDraftSupabaseMock(insertPayloads),
    );
    const probeFailRes = await POST(
      buildInitializeRequest({
        showInShorts: false,
        fileSizeBytes: 80 * 1024 * 1024,
        durationSeconds: null,
        width: null,
        height: null,
      }),
    );
    expect(probeFailRes.status).toBe(201);
    expect(insertPayloads[4]).toMatchObject({
      is_short: false,
      duration_seconds: null,
      width: null,
      height: null,
      status: "draft",
    });

    // 6. Regular video with valid numbers + out-of-range dimensions clamped to NULL (never fails upload)
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createDraftSupabaseMock(insertPayloads),
    );
    const regularWithNumbersRes = await POST(
      buildInitializeRequest({
        showInShorts: false,
        fileSizeBytes: 75 * 1024 * 1024,
        durationSeconds: 185,
        width: 1280,
        height: 720,
      }),
    );
    expect(regularWithNumbersRes.status).toBe(201);
    expect(insertPayloads[5]).toMatchObject({
      is_short: false,
      duration_seconds: 185,
      width: 1280,
      height: 720,
    });

    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createDraftSupabaseMock(insertPayloads),
    );
    const regularOutOfRangeRes = await POST(
      buildInitializeRequest({
        showInShorts: false,
        fileSizeBytes: 75 * 1024 * 1024,
        durationSeconds: 999_999,
        width: 99_999,
        height: -1,
      }),
    );
    expect(regularOutOfRangeRes.status).toBe(201);
    expect(insertPayloads[6]).toMatchObject({
      is_short: false,
      duration_seconds: null,
      width: null,
      height: null,
    });
  });
});
