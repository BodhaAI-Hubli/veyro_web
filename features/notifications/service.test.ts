import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockAuth, mockCreateServerSupabaseClient, mockResolvePublicThumbnailUrl } =
  vi.hoisted(() => ({
    mockAuth: vi.fn(),
    mockCreateServerSupabaseClient: vi.fn(),
    mockResolvePublicThumbnailUrl: vi.fn(),
  }));

vi.mock("@clerk/nextjs/server", () => ({ auth: mockAuth }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: mockCreateServerSupabaseClient,
}));
vi.mock("@/features/videos/hydration", () => ({
  resolvePublicThumbnailUrl: mockResolvePublicThumbnailUrl,
}));

import {
  getNotifications,
  hideNotification,
  markAllNotificationsRead,
  markNotificationRead,
  muteNotificationChannel,
  notifySubscribersOnChannelUpdate,
  notifySubscribersOnPublish,
} from "./service";

const AVATAR_BASE = "https://avatars.veyro.test";
const AVATAR_KEY = "channel-images/actor-1/avatar/a1111111-1111-4111-8111-111111111111.webp";

describe("features/notifications/service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL", AVATAR_BASE);
    mockResolvePublicThumbnailUrl.mockResolvedValue("https://thumb.test/v1.jpg");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns unauthenticated when signed out", async () => {
    mockAuth.mockResolvedValueOnce({ userId: null });
    expect(await getNotifications()).toEqual({ status: "unauthenticated" });
  });

  it("resolves actor avatar via NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL, excludes hidden rows, and omits thumbnail for subscriptions", async () => {
    const eqCalls: Array<[string, unknown]> = [];
    mockAuth.mockResolvedValueOnce({ userId: "clerk_1" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "me-1" }, error: null }),
              }),
            }),
          };
        }
        if (table === "notifications") {
          return {
            select: (_cols: string, opts?: { head?: boolean }) => {
              if (opts?.head) {
                return {
                  eq: (col: string, val: unknown) => {
                    eqCalls.push([`head:${col}`, val]);
                    return {
                      eq: (col2: string, val2: unknown) => {
                        eqCalls.push([`head:${col2}`, val2]);
                        return {
                          eq: async (col3: string, val3: unknown) => {
                            eqCalls.push([`head:${col3}`, val3]);
                            return { count: 2, error: null };
                          },
                        };
                      },
                    };
                  },
                };
              }
              return {
                eq: (col: string, val: unknown) => {
                  eqCalls.push([`list:${col}`, val]);
                  return {
                    eq: (col2: string, val2: unknown) => {
                      eqCalls.push([`list:${col2}`, val2]);
                      return {
                        order: () => ({
                          order: () => ({
                            limit: async () => ({
                              data: [
                                {
                                  id: "11111111-1111-4111-8111-111111111111",
                                  profile_id: "me-1",
                                  actor_profile_id: "actor-1",
                                  type: "subscription",
                                  video_id: "22222222-2222-4222-8222-222222222222",
                                  comment_id: null,
                                  channel_id: "ch-1",
                                  title: "New subscriber",
                                  message: "Hubli Bites subscribed to your channel.",
                                  target_url: "/channel/hublibites",
                                  is_read: false,
                                  is_hidden: false,
                                  created_at: "2026-12-31T10:00:00Z",
                                },
                              ],
                              error: null,
                            }),
                          }),
                        }),
                      };
                    },
                  };
                },
              };
            },
          };
        }
        if (table === "channels") {
          return {
            select: () => ({
              in: async () => ({
                data: [
                  {
                    id: "ch-actor-1",
                    profile_id: "actor-1",
                    channel_name: "Hubli Bites",
                    handle: "hublibites",
                    avatar_url: null,
                    avatar_storage_key: AVATAR_KEY,
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        if (table === "public_profiles") {
          return { select: () => ({ in: async () => ({ data: [], error: null }) }) };
        }
        if (table === "videos") {
          return {
            select: () => ({
              in: async () => ({
                data: [
                  {
                    id: "22222222-2222-4222-8222-222222222222",
                    title: "Best Idli",
                    is_short: false,
                    thumbnail_url: null,
                    thumbnail_storage_key: "thumbnails/p/v/t.jpg",
                  },
                ],
                error: null,
              }),
            }),
          };
        }
        return { select: () => ({ in: async () => ({ data: [], error: null }) }) };
      },
    });

    const result = await getNotifications({ filter: "all", limit: 30 });
    expect(result.status).toBe("ok");
    if (result.status !== "ok") return;
    expect(eqCalls).toContainEqual(["list:is_hidden", false]);
    expect(eqCalls).toContainEqual(["head:is_hidden", false]);
    expect(result.unreadCount).toBe(2);
    expect(result.notifications[0]).toMatchObject({
      actorName: "Hubli Bites",
      actorChannelId: "ch-actor-1",
      actorAvatarUrl: `${AVATAR_BASE}/${AVATAR_KEY}`,
      videoThumbnailUrl: null,
      message: "subscribed to your channel.",
      targetUrl: "/channel/hublibites",
      type: "subscription",
    });
  });

  it("validates UUID on markNotificationRead and hideNotification", async () => {
    expect(await markNotificationRead("not-a-uuid")).toEqual({ status: "invalid" });
    expect(await hideNotification("not-a-uuid")).toEqual({ status: "invalid" });

    mockAuth.mockResolvedValueOnce({ userId: "clerk_1" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "me-1" }, error: null }),
              }),
            }),
          };
        }
        return {
          update: () => ({
            eq: () => ({
              eq: () => ({
                select: () => ({
                  maybeSingle: async () => ({ data: null, error: null }),
                }),
              }),
            }),
          }),
        };
      },
    });

    expect(
      await markNotificationRead("33333333-3333-4333-8333-333333333333"),
    ).toEqual({ status: "not_found" });
  });

  it("hides an owned notification and returns updated unreadCount", async () => {
    const id = "33333333-3333-4333-8333-333333333333";
    mockAuth.mockResolvedValueOnce({ userId: "clerk_1" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "me-1" }, error: null }),
              }),
            }),
          };
        }
        return {
          update: () => ({
            eq: () => ({
              eq: () => ({
                select: () => ({
                  maybeSingle: async () => ({ data: { id }, error: null }),
                }),
              }),
            }),
          }),
          select: () => ({
            eq: () => ({
              eq: () => ({
                eq: async () => ({ count: 1, error: null }),
              }),
            }),
          }),
        };
      },
    });

    expect(await hideNotification(id)).toEqual({
      status: "ok",
      id,
      unreadCount: 1,
    });
  });

  it("mutes a channel idempotently (treats duplicate 23505 as success)", async () => {
    const channelId = "55555555-5555-4555-8555-555555555555";
    expect(await muteNotificationChannel("bad-id")).toEqual({
      status: "invalid",
    });

    mockAuth.mockResolvedValueOnce({ userId: "clerk_1" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: "me-1" }, error: null }),
              }),
            }),
          };
        }
        if (table === "channels") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: { id: channelId }, error: null }),
              }),
            }),
          };
        }
        return {
          insert: async () => ({ error: { code: "23505", message: "duplicate" } }),
        };
      },
    });

    expect(await muteNotificationChannel(channelId)).toEqual({
      status: "ok",
      channelId,
    });
  });

  it("marks all notifications read via RPC and handles publish notification failure gracefully", async () => {
    mockAuth.mockResolvedValueOnce({ userId: "clerk_1" });
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      rpc: async () => ({ data: 4, error: null }),
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: { id: "me-1" }, error: null }),
          }),
        }),
      }),
    });
    expect(await markAllNotificationsRead()).toEqual({
      status: "ok",
      updatedCount: 4,
      unreadCount: 0,
    });

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    mockCreateServerSupabaseClient.mockResolvedValueOnce({
      rpc: async () => ({ data: null, error: { code: "PGRST202", message: "missing" } }),
    });
    await expect(
      notifySubscribersOnPublish("44444444-4444-4444-8444-444444444444"),
    ).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();

    // Channel update validates message length and calls the RPC
    expect(
      await notifySubscribersOnChannelUpdate("bad-id", "Hello"),
    ).toEqual({ status: "invalid" });
    expect(
      await notifySubscribersOnChannelUpdate(
        "55555555-5555-4555-8555-555555555555",
        "   ",
      ),
    ).toEqual({ status: "invalid" });
    expect(
      await notifySubscribersOnChannelUpdate(
        "55555555-5555-4555-8555-555555555555",
        "a".repeat(241),
      ),
    ).toEqual({ status: "invalid" });

    const rpcSpy = vi.fn(async () => ({ data: 3, error: null }));
    mockCreateServerSupabaseClient.mockResolvedValueOnce({ rpc: rpcSpy });
    expect(
      await notifySubscribersOnChannelUpdate(
        "55555555-5555-4555-8555-555555555555",
        "  Going live in Hubballi at 6 PM!  ",
      ),
    ).toEqual({ status: "ok" });
    expect(rpcSpy).toHaveBeenCalledWith("notify_subscribers_on_channel_update", {
      p_channel_id: "55555555-5555-4555-8555-555555555555",
      p_message: "Going live in Hubballi at 6 PM!",
    });
  });
});
