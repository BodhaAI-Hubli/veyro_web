import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockCreateServerSupabaseClient,
  mockCheckRateLimit,
  mockVerifyChannelImageObject,
  mockReadHeaderBytes,
  mockPromote,
  mockDeleteObject,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
  mockCheckRateLimit: vi.fn(),
  mockVerifyChannelImageObject: vi.fn(),
  mockReadHeaderBytes: vi.fn(),
  mockPromote: vi.fn(),
  mockDeleteObject: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({ auth: mockAuth }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));
vi.mock("@/features/channels/rate-limit", () => ({
  checkChannelImageRateLimit: mockCheckRateLimit,
}));
vi.mock("@/features/channels/image-url", async () => {
  const actual = await vi.importActual<typeof import("@/features/channels/image-url")>(
    "@/features/channels/image-url",
  );
  return {
    ...actual,
    resolveChannelImageUrl: vi.fn((key: string) => `https://avatars.example/${key}`),
  };
});
vi.mock("@/lib/b2", () => ({
  getMaxChannelImageSize: (kind: "avatar" | "banner") =>
    kind === "avatar" ? 2 * 1024 * 1024 : 4 * 1024 * 1024,
  normalizeMimeType: (s: string) => s.split(";")[0].trim().toLowerCase(),
  isAllowedThumbnailType: (s: string) =>
    ["image/jpeg", "image/png", "image/webp"].includes(s.split(";")[0].trim().toLowerCase()),
  resolveVerifiedChannelImageDestination: (key: string, profileId: string, kind: string) => {
    const prefix = `channel-images/pending/${profileId}/${kind}/`;
    if (!key.startsWith(prefix)) return null;
    const filename = key.slice(prefix.length);
    if (!/^[0-9a-f-]+\.(jpg|png|webp)$/i.test(filename)) return null;
    return `channel-images/${profileId}/${kind}/${filename}`;
  },
  verifyChannelImageObject: mockVerifyChannelImageObject,
  readStorageObjectHeaderBytes: mockReadHeaderBytes,
  promoteChannelImageObject: mockPromote,
  deleteChannelImageObject: mockDeleteObject,
}));

import { POST } from "./route";

const PROFILE_ID = "11111111-1111-4111-8111-111111111111";
const PENDING_KEY = `channel-images/pending/${PROFILE_ID}/avatar/33333333-3333-4333-8333-333333333333.png`;

describe("POST /api/studio/channel/image/complete", () => {
  const rpcMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: "clerk_1" });
    mockCheckRateLimit.mockReturnValue({ allowed: true });
    mockDeleteObject.mockResolvedValue(undefined);
    mockPromote.mockResolvedValue(undefined);
    rpcMock.mockResolvedValue({ data: "channel-images/old/avatar.png", error: null });
    mockCreateServerSupabaseClient.mockResolvedValue({
      rpc: rpcMock,
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () =>
              table === "profiles"
                ? { data: { id: PROFILE_ID }, error: null }
                : { data: { id: "ch-1", handle: "hublicreator" }, error: null },
          }),
        }),
      }),
    });
  });

  it("rejects foreign profile keys and spoofed magic bytes (deleting the pending upload)", async () => {
    const foreignRes = await POST(
      new Request("http://localhost/api/studio/channel/image/complete", {
        method: "POST",
        body: JSON.stringify({
          kind: "avatar",
          storageKey:
            "channel-images/pending/99999999-9999-4999-8999-999999999999/avatar/33333333-3333-4333-8333-333333333333.png",
        }),
      }),
    );
    expect(foreignRes.status).toBe(400);
    expect(mockPromote).not.toHaveBeenCalled();

    // Claimed PNG, actual bytes are HTML/JS
    mockVerifyChannelImageObject.mockResolvedValueOnce({
      exists: true,
      contentLength: 2048,
      contentType: "image/png",
    });
    mockReadHeaderBytes.mockResolvedValueOnce(
      new Uint8Array([0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e, 0, 0, 0, 0]),
    );

    const spoofRes = await POST(
      new Request("http://localhost/api/studio/channel/image/complete", {
        method: "POST",
        body: JSON.stringify({ kind: "avatar", storageKey: PENDING_KEY }),
      }),
    );
    expect(spoofRes.status).toBe(400);
    expect(mockDeleteObject).toHaveBeenCalledWith(PENDING_KEY);
    expect(mockPromote).not.toHaveBeenCalled();
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("promotes verified PNG, calls set_channel_image RPC, and cleans up old image best-effort", async () => {
    mockVerifyChannelImageObject.mockResolvedValueOnce({
      exists: true,
      contentLength: 102400,
      contentType: "image/png",
    });
    mockReadHeaderBytes.mockResolvedValueOnce(
      new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]),
    );

    const res = await POST(
      new Request("http://localhost/api/studio/channel/image/complete", {
        method: "POST",
        body: JSON.stringify({ kind: "avatar", storageKey: PENDING_KEY }),
      }),
    );

    expect(res.status).toBe(200);
    const dest = `channel-images/${PROFILE_ID}/avatar/33333333-3333-4333-8333-333333333333.png`;
    expect(mockPromote).toHaveBeenCalledWith(PENDING_KEY, dest, "image/png");
    expect(rpcMock).toHaveBeenCalledWith("set_channel_image", {
      p_kind: "avatar",
      p_storage_key: dest,
    });
    expect(mockDeleteObject).toHaveBeenCalledWith("channel-images/old/avatar.png");
  });
});
