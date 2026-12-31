import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockCreateServerSupabaseClient,
  mockCreateChannelImageUploadUrl,
  mockCheckRateLimit,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
  mockCreateChannelImageUploadUrl: vi.fn(),
  mockCheckRateLimit: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: mockAuth }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));
vi.mock("@/features/channels/rate-limit", () => ({
  checkChannelImageRateLimit: mockCheckRateLimit,
}));
vi.mock("@/lib/b2", async () => {
  const actual = await vi.importActual<typeof import("@/lib/b2")>("@/lib/b2").catch(() => null);
  return {
    CHANNEL_IMAGE_CACHE_CONTROL: "public, max-age=31536000, immutable",
    MAX_AVATAR_SIZE: 2 * 1024 * 1024,
    MAX_BANNER_SIZE: 4 * 1024 * 1024,
    getMaxChannelImageSize: (kind: "avatar" | "banner") =>
      kind === "avatar" ? 2 * 1024 * 1024 : 4 * 1024 * 1024,
    normalizeMimeType: (s: string) => s.split(";")[0].trim().toLowerCase(),
    isAllowedThumbnailType: (s: string) =>
      ["image/jpeg", "image/png", "image/webp"].includes(s.split(";")[0].trim().toLowerCase()),
    buildPendingChannelImageKey: (p: string, k: string, id: string, mime: string) =>
      `channel-images/pending/${p}/${k}/${id}.${mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg"}`,
    createChannelImageUploadUrl: mockCreateChannelImageUploadUrl,
    ...(actual ? {} : {}),
  };
});

import { POST } from "./route";

describe("POST /api/studio/channel/image/sign", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: "clerk_1" });
    mockCheckRateLimit.mockReturnValue({ allowed: true });
    mockCreateChannelImageUploadUrl.mockResolvedValue("https://signed.example/put");
    mockCreateServerSupabaseClient.mockResolvedValue({
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () =>
              table === "profiles"
                ? { data: { id: "11111111-1111-4111-8111-111111111111" }, error: null }
                : { data: { id: "22222222-2222-4222-8222-222222222222" }, error: null },
          }),
        }),
      }),
    });
  });

  it("rejects unauthorized, oversized avatar/banner, and unsupported MIME types", async () => {
    mockAuth.mockResolvedValueOnce({ userId: null });
    expect(
      (
        await POST(
          new Request("http://localhost/api/studio/channel/image/sign", {
            method: "POST",
            body: JSON.stringify({ kind: "avatar", mimeType: "image/png", fileSizeBytes: 1000 }),
          }),
        )
      ).status,
    ).toBe(401);

    expect(
      (
        await POST(
          new Request("http://localhost/api/studio/channel/image/sign", {
            method: "POST",
            body: JSON.stringify({ kind: "avatar", mimeType: "image/svg+xml", fileSizeBytes: 1000 }),
          }),
        )
      ).status,
    ).toBe(400);

    expect(
      (
        await POST(
          new Request("http://localhost/api/studio/channel/image/sign", {
            method: "POST",
            body: JSON.stringify({
              kind: "avatar",
              mimeType: "image/png",
              fileSizeBytes: 2 * 1024 * 1024 + 1,
            }),
          }),
        )
      ).status,
    ).toBe(400);

    expect(
      (
        await POST(
          new Request("http://localhost/api/studio/channel/image/sign", {
            method: "POST",
            body: JSON.stringify({
              kind: "banner",
              mimeType: "image/webp",
              fileSizeBytes: 4 * 1024 * 1024 + 1,
            }),
          }),
        )
      ).status,
    ).toBe(400);
  });

  it("signs a server-owned pending key for valid avatar and banner requests", async () => {
    const res = await POST(
      new Request("http://localhost/api/studio/channel/image/sign", {
        method: "POST",
        body: JSON.stringify({
          kind: "banner",
          mimeType: "image/webp",
          fileSizeBytes: 3 * 1024 * 1024,
        }),
      }),
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      storageKey: string;
      uploadUrl: string;
      cacheControl: string;
    };
    expect(json.uploadUrl).toBe("https://signed.example/put");
    expect(json.cacheControl).toBe("public, max-age=31536000, immutable");
    expect(mockCreateChannelImageUploadUrl).toHaveBeenCalledWith(
      json.storageKey,
      "image/webp",
      3 * 1024 * 1024,
    );
    expect(json.storageKey).toMatch(
      /^channel-images\/pending\/11111111-1111-4111-8111-111111111111\/banner\/[0-9a-f-]+\.webp$/,
    );
  });
});
