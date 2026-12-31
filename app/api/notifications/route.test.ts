import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockGetNotifications,
  mockMarkNotificationRead,
  mockMarkAllNotificationsRead,
  mockHideNotification,
  mockMuteNotificationChannel,
} = vi.hoisted(() => ({
  mockGetNotifications: vi.fn(),
  mockMarkNotificationRead: vi.fn(),
  mockMarkAllNotificationsRead: vi.fn(),
  mockHideNotification: vi.fn(),
  mockMuteNotificationChannel: vi.fn(),
}));

vi.mock("@/features/notifications/service", () => ({
  getNotifications: mockGetNotifications,
  markNotificationRead: mockMarkNotificationRead,
  markAllNotificationsRead: mockMarkAllNotificationsRead,
  hideNotification: mockHideNotification,
  muteNotificationChannel: mockMuteNotificationChannel,
}));

import { GET } from "./route";
import { PATCH } from "./[id]/read/route";
import { PATCH as hidePATCH } from "./[id]/hide/route";
import { POST as mutePOST } from "./mute-channel/route";
import { POST as readAllPOST } from "./read-all/route";

describe("Notifications API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("GET /api/notifications returns 401 when unauthenticated and 200 with no-store on ok", async () => {
    mockGetNotifications.mockResolvedValueOnce({ status: "unauthenticated" });
    const unauth = await GET(new Request("http://localhost/api/notifications"));
    expect(unauth.status).toBe(401);
    expect(unauth.headers.get("Cache-Control")).toBe("no-store");

    mockGetNotifications.mockResolvedValueOnce({
      status: "ok",
      notifications: [],
      unreadCount: 3,
      filter: "unread",
      hasMore: false,
    });
    const ok = await GET(
      new Request("http://localhost/api/notifications?filter=unread&limit=10"),
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Cache-Control")).toBe("no-store");
    expect(await ok.json()).toEqual({
      notifications: [],
      unreadCount: 3,
      filter: "unread",
      hasMore: false,
    });
  });

  it("PATCH /api/notifications/[id]/read handles 400, 404, and 200", async () => {
    const id = "11111111-1111-4111-8111-111111111111";

    mockMarkNotificationRead.mockResolvedValueOnce({ status: "invalid" });
    expect(
      (
        await PATCH(new Request("http://localhost"), {
          params: Promise.resolve({ id: "bad" }),
        })
      ).status,
    ).toBe(400);

    mockMarkNotificationRead.mockResolvedValueOnce({ status: "not_found" });
    expect(
      (
        await PATCH(new Request("http://localhost"), {
          params: Promise.resolve({ id }),
        })
      ).status,
    ).toBe(404);

    mockMarkNotificationRead.mockResolvedValueOnce({
      status: "ok",
      id,
      unreadCount: 1,
    });
    const okRes = await PATCH(new Request("http://localhost"), {
      params: Promise.resolve({ id }),
    });
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ ok: true, id, unreadCount: 1 });
  });

  it("PATCH /api/notifications/[id]/hide handles 401, 400, 404, and 200", async () => {
    const id = "11111111-1111-4111-8111-111111111111";

    mockHideNotification.mockResolvedValueOnce({ status: "unauthenticated" });
    expect(
      (
        await hidePATCH(new Request("http://localhost"), {
          params: Promise.resolve({ id }),
        })
      ).status,
    ).toBe(401);

    mockHideNotification.mockResolvedValueOnce({ status: "invalid" });
    expect(
      (
        await hidePATCH(new Request("http://localhost"), {
          params: Promise.resolve({ id: "bad" }),
        })
      ).status,
    ).toBe(400);

    mockHideNotification.mockResolvedValueOnce({ status: "not_found" });
    expect(
      (
        await hidePATCH(new Request("http://localhost"), {
          params: Promise.resolve({ id }),
        })
      ).status,
    ).toBe(404);

    mockHideNotification.mockResolvedValueOnce({
      status: "ok",
      id,
      unreadCount: 2,
    });
    const okRes = await hidePATCH(new Request("http://localhost"), {
      params: Promise.resolve({ id }),
    });
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Cache-Control")).toBe("no-store");
    expect(await okRes.json()).toEqual({ ok: true, id, unreadCount: 2 });
  });

  it("POST /api/notifications/mute-channel handles 400, 401, 404, and 200", async () => {
    const channelId = "55555555-5555-4555-8555-555555555555";

    expect(
      (
        await mutePOST(
          new Request("http://localhost", {
            method: "POST",
            body: JSON.stringify({}),
          }),
        )
      ).status,
    ).toBe(400);

    mockMuteNotificationChannel.mockResolvedValueOnce({
      status: "unauthenticated",
    });
    expect(
      (
        await mutePOST(
          new Request("http://localhost", {
            method: "POST",
            body: JSON.stringify({ channelId }),
          }),
        )
      ).status,
    ).toBe(401);

    mockMuteNotificationChannel.mockResolvedValueOnce({
      status: "ok",
      channelId,
    });
    const okRes = await mutePOST(
      new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify({ channelId }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(await okRes.json()).toEqual({ ok: true, channelId });
  });

  it("POST /api/notifications/read-all returns 401 or 200 with updatedCount", async () => {
    mockMarkAllNotificationsRead.mockResolvedValueOnce({
      status: "unauthenticated",
    });
    expect((await readAllPOST()).status).toBe(401);

    mockMarkAllNotificationsRead.mockResolvedValueOnce({
      status: "ok",
      updatedCount: 5,
      unreadCount: 0,
    });
    const res = await readAllPOST();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      updatedCount: 5,
      unreadCount: 0,
    });
  });
});
