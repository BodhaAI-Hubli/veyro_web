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

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));

vi.mock("@/features/videos/service", () => ({
  PUBLIC_VIDEO_FEED_SELECT: "id, title, status, visibility",
  hydrateFeedRows: vi.fn(async (rows) => rows),
}));

import {
  getChannelViewerState,
  getUserSubscriptionsFeed,
  subscribeToChannel,
  unsubscribeFromChannel,
} from "./subscriptions";

const CHANNEL_ID = "11111111-1111-4111-8111-111111111111";
const VIEWER_PROFILE_ID = "22222222-2222-4222-8222-222222222222";
const OTHER_PROFILE_ID = "33333333-3333-4333-8333-333333333333";

describe("features/channels/subscriptions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue({ userId: "clerk_viewer" });
  });

  it("rejects self-subscribe before inserting", async () => {
    const insertSpy = vi.fn();

    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: VIEWER_PROFILE_ID },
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
                  data: {
                    id: CHANNEL_ID,
                    profile_id: VIEWER_PROFILE_ID,
                    handle: "mychannel",
                    subscriber_count: 5,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "subscriptions") {
          return { insert: insertSpy };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const result = await subscribeToChannel(CHANNEL_ID);
    expect(result).toEqual({
      status: "self_subscribe",
      message: "You cannot subscribe to your own channel.",
    });
    expect(insertSpy).not.toHaveBeenCalled();
  });

  it("treats duplicate key 23505 on insert as already subscribed success", async () => {
    let channelSelectCount = 0;

    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: VIEWER_PROFILE_ID },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "channels") {
          channelSelectCount += 1;
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data:
                    channelSelectCount === 1
                      ? {
                          id: CHANNEL_ID,
                          profile_id: OTHER_PROFILE_ID,
                          handle: "creator1",
                          subscriber_count: 14,
                        }
                      : { subscriber_count: 14 },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "subscriptions") {
          return {
            insert: async () => ({
              error: { code: "23505", message: "duplicate key value violates unique constraint" },
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const result = await subscribeToChannel(CHANNEL_ID);
    expect(result).toEqual({
      status: "ok",
      subscribed: true,
      subscriberCount: 14,
    });
  });

  it("maps RLS violation 42501 on insert to no_public_videos", async () => {
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: VIEWER_PROFILE_ID },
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
                  data: {
                    id: CHANNEL_ID,
                    profile_id: OTHER_PROFILE_ID,
                    handle: "emptycreator",
                    subscriber_count: 0,
                  },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "subscriptions") {
          return {
            insert: async () => ({
              error: { code: "42501", message: "new row violates row-level security policy" },
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const result = await subscribeToChannel(CHANNEL_ID);
    expect(result).toEqual({
      status: "no_public_videos",
      message: "This channel has no public videos yet",
    });
  });

  it("unsubscribes cleanly even if the subscription row is already missing", async () => {
    let channelSelectCount = 0;

    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: VIEWER_PROFILE_ID },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "channels") {
          channelSelectCount += 1;
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data:
                    channelSelectCount === 1
                      ? {
                          id: CHANNEL_ID,
                          profile_id: OTHER_PROFILE_ID,
                          handle: "creator1",
                          subscriber_count: 13,
                        }
                      : { subscriber_count: 13 },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "subscriptions") {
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

    const result = await unsubscribeFromChannel(CHANNEL_ID);
    expect(result).toEqual({
      status: "ok",
      subscribed: false,
      subscriberCount: 13,
    });
    expect(mockRevalidateTag).toHaveBeenCalledWith("channel-creator1", {
      expire: 0,
    });
    expect(mockRevalidatePath).toHaveBeenCalledWith("/subscriptions");
  });

  it("loads subscribed channels and filters feed strictly to ready public videos", async () => {
    const inSpy = vi.fn();
    const statusEqSpy = vi.fn();
    const visibilityEqSpy = vi.fn();

    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: vi.fn((table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: VIEWER_PROFILE_ID },
                  error: null,
                }),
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
                      channel_id: CHANNEL_ID,
                      created_at: "2026-12-10T00:00:00.000Z",
                      channels: {
                        id: CHANNEL_ID,
                        channel_name: "Creator One",
                        handle: "creator1",
                        avatar_url: null,
                        subscriber_count: 25,
                      },
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === "videos") {
          return {
            select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
              if (opts?.head) {
                return {
                  in: (col: string, vals: string[]) => {
                    inSpy(col, vals);
                    return {
                      eq: (sc: string, sv: string) => {
                        statusEqSpy(sc, sv);
                        return {
                          eq: async (vc: string, vv: string) => {
                            visibilityEqSpy(vc, vv);
                            return { count: 1, error: null };
                          },
                        };
                      },
                    };
                  },
                };
              }
              return {
                in: () => ({
                  eq: () => ({
                    eq: () => ({
                      order: () => ({
                        range: async () => ({
                          data: [
                            {
                              id: "44444444-4444-4444-8444-444444444444",
                              title: "Latest Sub Video",
                              status: "ready",
                              visibility: "public",
                            },
                          ],
                          error: null,
                        }),
                      }),
                    }),
                  }),
                }),
              };
            },
          };
        }
        throw new Error(`Unexpected table ${table}`);
      }),
    });

    const feed = await getUserSubscriptionsFeed({ page: 1, pageSize: 12 });
    expect(feed.status).toBe("ok");
    expect(feed.channels).toHaveLength(1);
    expect(feed.videos).toHaveLength(1);
    expect(inSpy).toHaveBeenCalledWith("channel_id", [CHANNEL_ID]);
    expect(statusEqSpy).toHaveBeenCalledWith("status", "ready");
    expect(visibilityEqSpy).toHaveBeenCalledWith("visibility", "public");

    mockAuth.mockResolvedValueOnce({ userId: null });
    expect(await getChannelViewerState(CHANNEL_ID, OTHER_PROFILE_ID)).toEqual({
      isSignedIn: false,
      isOwnChannel: false,
      isSubscribed: false,
    });
  });

  it("filters subscriptions feed by channelId only when the channel is subscribed", async () => {
    const CHANNEL_TWO = "55555555-5555-4555-8555-555555555555";
    const UNSUBSCRIBED_CHANNEL = "66666666-6666-4666-8666-666666666666";

    function createSubClient(inSpy: (col: string, vals: string[]) => void) {
      return {
        from: vi.fn((table: string) => {
          if (table === "profiles") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({
                    data: { id: VIEWER_PROFILE_ID },
                    error: null,
                  }),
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
                        channel_id: CHANNEL_ID,
                        created_at: "2026-12-10T00:00:00.000Z",
                        channels: {
                          id: CHANNEL_ID,
                          channel_name: "Creator One",
                          handle: "creator1",
                          avatar_url: null,
                          subscriber_count: 10,
                        },
                      },
                      {
                        channel_id: CHANNEL_TWO,
                        created_at: "2026-12-09T00:00:00.000Z",
                        channels: {
                          id: CHANNEL_TWO,
                          channel_name: "Creator Two",
                          handle: "creator2",
                          avatar_url: null,
                          subscriber_count: 20,
                        },
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            };
          }
          if (table === "videos") {
            return {
              select: (_cols: string, opts?: { count?: string; head?: boolean }) => {
                if (opts?.head) {
                  return {
                    in: (col: string, vals: string[]) => {
                      inSpy(col, vals);
                      return {
                        eq: () => ({
                          eq: async () => ({ count: 1, error: null }),
                        }),
                      };
                    },
                  };
                }
                return {
                  in: () => ({
                    eq: () => ({
                      eq: () => ({
                        order: () => ({
                          range: async () => ({ data: [], error: null }),
                        }),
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
    }

    const filteredInSpy = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createSubClient(filteredInSpy),
    );
    const filtered = await getUserSubscriptionsFeed({
      page: 1,
      pageSize: 12,
      channelId: CHANNEL_TWO,
    });
    expect(filtered.activeChannelId).toBe(CHANNEL_TWO);
    expect(filteredInSpy).toHaveBeenCalledWith("channel_id", [CHANNEL_TWO]);

    const fallbackInSpy = vi.fn();
    mockCreateServerSupabaseClient.mockResolvedValueOnce(
      createSubClient(fallbackInSpy),
    );
    const fallback = await getUserSubscriptionsFeed({
      page: 1,
      pageSize: 12,
      channelId: UNSUBSCRIBED_CHANNEL,
    });
    expect(fallback.activeChannelId).toBeNull();
    expect(fallbackInSpy).toHaveBeenCalledWith("channel_id", [
      CHANNEL_ID,
      CHANNEL_TWO,
    ]);
  });
});
