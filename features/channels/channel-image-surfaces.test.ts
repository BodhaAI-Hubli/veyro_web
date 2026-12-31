import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockPublicFrom, mockAuth, mockCreateServerSupabaseClient } = vi.hoisted(() => ({
  mockPublicFrom: vi.fn(),
  mockAuth: vi.fn(),
  mockCreateServerSupabaseClient: vi.fn(),
}));

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mockAuth }));
vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: { from: mockPublicFrom },
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

import { PUBLIC_VIDEO_FEED_SELECT, hydrateFeedRows } from "@/features/videos/hydration";
import { WATCH_VIDEO_SELECT } from "@/features/videos/service";
import { getChannelByHandle, getCreatorsDirectory } from "./service";
import { getUserSubscriptionsFeed } from "./subscriptions";
import { listVideoComments } from "@/features/comments/service";
import { getCreatorDashboardExtras } from "./studio-dashboard";

const BASE = "https://avatars.veyro.test";
const AVATAR_KEY = "channel-images/p1/avatar/a1111111-1111-4111-8111-111111111111.webp";
const BANNER_KEY = "channel-images/p1/banner/b2222222-2222-4222-8222-222222222222.png";
const EXPECTED_AVATAR = `${BASE}/${AVATAR_KEY}`;
const EXPECTED_BANNER = `${BASE}/${BANNER_KEY}`;

describe("channel image key resolution across all surfaces", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL", BASE);
    mockAuth.mockResolvedValue({ userId: null });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("includes avatar_storage_key in shared video, watch, and feed selects and resolves on hydration", async () => {
    expect(PUBLIC_VIDEO_FEED_SELECT).toContain("avatar_storage_key");
    expect(WATCH_VIDEO_SELECT).toContain("avatar_storage_key");

    const [hydrated] = await hydrateFeedRows([
      {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Hubli Morning",
        status: "ready",
        visibility: "public",
        thumbnail_url: "https://thumb.example/1.jpg",
        channels: {
          channel_name: "Hubli Walks",
          handle: "hubliwalks",
          avatar_url: null,
          avatar_storage_key: AVATAR_KEY,
        },
      },
    ]);

    const ch = Array.isArray(hydrated.channels)
      ? hydrated.channels[0]
      : hydrated.channels;
    expect(ch?.avatar_url).toBe(EXPECTED_AVATAR);
  });

  it("resolves avatar_storage_key and banner_storage_key on getChannelByHandle", async () => {
    mockPublicFrom.mockReturnValue({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              id: "ch-1",
              profile_id: "p1",
              channel_name: "Hubli Creator",
              handle: "hublicreator",
              description: "Local stories",
              avatar_url: null,
              banner_url: null,
              avatar_storage_key: AVATAR_KEY,
              banner_storage_key: BANNER_KEY,
              subscriber_count: 10,
              region: "dharwad",
              area: "vidyanagar",
              primary_category: "local-news",
              is_verified_local: true,
              featured_video_id: null,
            },
            error: null,
          }),
        }),
      }),
    });

    const channel = await getChannelByHandle("hublicreator");
    expect(channel?.avatar_url).toBe(EXPECTED_AVATAR);
    expect(channel?.banner_url).toBe(EXPECTED_BANNER);
  });

  it("resolves avatar_storage_key in getCreatorsDirectory", async () => {
    mockPublicFrom.mockImplementation((table: string) => {
      if (table === "channels") {
        return {
          select: () => ({
            order: () => ({
              order: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: "ch-1",
                        channel_name: "Hubli Creator",
                        handle: "hublicreator",
                        description: null,
                        avatar_url: null,
                        avatar_storage_key: AVATAR_KEY,
                        subscriber_count: 5,
                        area: "vidyanagar",
                        primary_category: "food",
                        is_verified_local: true,
                        is_featured: false,
                        featured_note: null,
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              in: async () => ({ data: [{ channel_id: "ch-1" }], error: null }),
            }),
          }),
        }),
      };
    });

    const result = await getCreatorsDirectory();
    expect(result.creators[0]?.avatar_url).toBe(EXPECTED_AVATAR);
  });

  it("resolves avatar_storage_key on Subscriptions list", async () => {
    mockAuth.mockResolvedValueOnce({ userId: "clerk_1" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "viewer-1" }, error: null }),
              }),
            }),
          };
        }
        if (table === "subscriptions") {
          return {
            select: () => ({
              eq: () => ({
                order: async () => ({
                  data: [
                    {
                      channel_id: "ch-1",
                      created_at: "2026-12-01T00:00:00Z",
                      channels: {
                        id: "ch-1",
                        channel_name: "Hubli Creator",
                        handle: "hublicreator",
                        avatar_url: null,
                        avatar_storage_key: AVATAR_KEY,
                        subscriber_count: 12,
                      },
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            in: () => ({
              eq: () => ({
                eq: () => ({
                  order: () => ({
                    range: async () => ({ data: [], count: 0, error: null }),
                  }),
                }),
              }),
            }),
            eq: () => ({
              eq: () => ({
                in: () => ({
                  order: () => ({
                    range: async () => ({ data: [], count: 0, error: null }),
                  }),
                }),
              }),
            }),
          }),
        };
      },
    });

    const subFeed = await getUserSubscriptionsFeed();
    expect(subFeed.channels[0]?.avatar_url).toBe(EXPECTED_AVATAR);
  });

  it("resolves avatar_storage_key on Comments author lookup", async () => {
    const videoId = "22222222-2222-4222-8222-222222222222";
    mockPublicFrom.mockImplementation((table: string) => {
      if (table === "videos") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: videoId,
                  profile_id: "owner-1",
                  status: "ready",
                  visibility: "public",
                  comment_count: 1,
                  comments_enabled: true,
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
                          id: "c1",
                          video_id: videoId,
                          profile_id: "p1",
                          body: "Nice video!",
                          created_at: "2026-12-01T00:00:00Z",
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
      return {
        select: () => ({
          in: async () => ({
            data: [
              {
                profile_id: "p1",
                channel_name: "Commenter",
                handle: "commenter",
                avatar_url: null,
                avatar_storage_key: AVATAR_KEY,
              },
            ],
            error: null,
          }),
        }),
      };
    });

    const comments = await listVideoComments(videoId);
    expect(comments.comments[0]?.author.avatar_url).toBe(EXPECTED_AVATAR);
  });

  it("resolves avatar_storage_key in Studio dashboard checklist and tolerates missing 20261228 area column", async () => {
    mockAuth.mockResolvedValueOnce({ userId: "clerk_1" });
    let channelCallCount = 0;
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      rpc: async () => ({ data: null, error: { code: "PGRST202", message: "missing" } }),
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "p1" }, error: null }),
              }),
            }),
          };
        }
        if (table === "channels") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => {
                  channelCallCount += 1;
                  if (channelCallCount === 1) {
                    return {
                      data: {
                        id: "ch-1",
                        avatar_url: null,
                        avatar_storage_key: AVATAR_KEY,
                        area: "vidyanagar",
                      },
                      error: null,
                    };
                  }
                  return { data: null, error: null };
                },
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: async () => ({ count: 1, error: null }),
              order: () => ({
                limit: async () => ({ data: [], error: null }),
              }),
            }),
          }),
        };
      },
    });

    const extras = await getCreatorDashboardExtras();
    expect(extras.avatarUrl).toBe(EXPECTED_AVATAR);
    expect(extras.checklist.hasAvatar).toBe(true);
    expect(extras.checklist.hasArea).toBe(true);
  });
});
