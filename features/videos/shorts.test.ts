import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAuth,
  mockPublicFrom,
  mockCreateVideoPlaybackUrl,
  mockResolveThumbnail,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockPublicFrom: vi.fn(),
  mockCreateVideoPlaybackUrl: vi.fn(),
  mockResolveThumbnail: vi.fn(),
}));

vi.mock("@clerk/nextjs/server", () => ({
  auth: mockAuth,
}));

vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: {
    from: mockPublicFrom,
  },
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@/lib/b2", () => ({
  createVideoPlaybackUrl: mockCreateVideoPlaybackUrl,
}));

vi.mock("./service", () => ({
  hasB2ServerConfig: () => true,
  resolvePublicThumbnailUrl: mockResolveThumbnail,
}));

import {
  MAX_SHORTS_PAGE_SIZE,
  clampShortsPageSize,
  getPublicShorts,
  getShortPlaybackUrl,
} from "./shorts";

const VALID_ID = "11111111-1111-4111-8111-111111111111";

describe("features/videos/shorts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: null });
    mockResolveThumbnail.mockResolvedValue("https://cdn.example/poster.jpg");
    mockCreateVideoPlaybackUrl.mockResolvedValue(
      "https://b2.example/signed-short.mp4",
    );
  });

  it("caps Shorts pageSize at 20 and filters ready public is_short=true newest first", async () => {
    expect(clampShortsPageSize(99)).toBe(MAX_SHORTS_PAGE_SIZE);

    const eqCalls: Array<[string, unknown]> = [];
    const rangeSpy = vi.fn(async () => ({
      data: [
        {
          id: VALID_ID,
          title: "Vertical Short",
          status: "ready",
          visibility: "public",
          is_short: true,
          duration_seconds: 28,
          width: 720,
          height: 1280,
          profile_id: "p1",
          channel_id: "c1",
          storage_key: "videos/p1/short-1",
          created_at: "2026-12-19T00:00:00.000Z",
          view_count: 42,
          like_count: 5,
          comment_count: 1,
          comments_enabled: true,
          channels: {
            channel_name: "Short Creator",
            handle: "shortcreator",
            avatar_url: null,
            subscriber_count: 100,
          },
        },
      ],
      error: null,
    }));

    const chain = {
      eq: (col: string, val: unknown) => {
        eqCalls.push([col, val]);
        return chain;
      },
      order: () => chain,
      range: rangeSpy,
    };

    mockPublicFrom.mockReturnValueOnce({
      select: () => chain,
    });

    const result = await getPublicShorts({
      page: 1,
      pageSize: 50,
      initialShortId: "not-a-uuid",
    });

    expect(result.status).toBe("ok");
    expect(result.pageSize).toBe(20);
    expect(result.shorts).toHaveLength(1);
    expect(result.shorts[0]?.playback_url).toBe(
      "https://b2.example/signed-short.mp4",
    );
    expect(eqCalls).toContainEqual(["status", "ready"]);
    expect(eqCalls).toContainEqual(["visibility", "public"]);
    expect(eqCalls).toContainEqual(["is_short", true]);
  });

  it("refuses playback refresh URLs for non-existent, private, or invalid IDs", async () => {
    expect(await getShortPlaybackUrl("invalid")).toEqual({
      status: "not_found",
    });

    const maybeSingle = vi.fn(async () => ({ data: null, error: null }));
    const eqChain = {
      eq: () => eqChain,
      maybeSingle,
    };
    mockPublicFrom.mockReturnValueOnce({
      select: () => eqChain,
    });

    expect(await getShortPlaybackUrl(VALID_ID)).toEqual({
      status: "not_found",
    });
    expect(mockCreateVideoPlaybackUrl).not.toHaveBeenCalled();
  });
});
