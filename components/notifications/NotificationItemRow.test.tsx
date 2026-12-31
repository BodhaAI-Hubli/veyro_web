import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { NotificationItem } from "@/features/notifications/types";
import NotificationItemRow from "./NotificationItemRow";

const BASE_ITEM: NotificationItem = {
  id: "11111111-1111-4111-8111-111111111111",
  type: "new_video",
  title: "New upload",
  message: 'uploaded: "Hubli Morning"',
  targetUrl: "/watch/22222222-2222-4222-8222-222222222222",
  isRead: false,
  createdAt: "2026-12-31T10:00:00Z",
  actorName: "Hubli Bites",
  actorHandle: "hublibites",
  actorAvatarUrl: null,
  actorChannelId: "ch-actor-1",
  videoId: "22222222-2222-4222-8222-222222222222",
  videoTitle: "Hubli Morning",
  videoThumbnailUrl: "https://thumb.example/1.jpg",
  commentId: null,
  channelId: "ch-actor-1",
};

describe("components/notifications/NotificationItemRow", () => {
  it("keeps the ⋮ menu button outside the navigation Link so clicking it never navigates", () => {
    const html = renderToStaticMarkup(
      createElement(NotificationItemRow, { item: BASE_ITEM }),
    );
    const linkEnd = html.indexOf("</a>");
    const menuBtnStart = html.indexOf('aria-haspopup="menu"');

    expect(linkEnd).toBeGreaterThan(-1);
    expect(menuBtnStart).toBeGreaterThan(linkEnd);
    expect(html).toContain("bg-veyro-coral");
    expect(html).toContain("https://thumb.example/1.jpg");
  });

  it("renders Hide this notification (EyeOff) and Turn off all from {Channel Name} (BellOff) when channel exists", () => {
    const openHtml = renderToStaticMarkup(
      createElement(NotificationItemRow, {
        item: BASE_ITEM,
        defaultMenuOpen: true,
      }),
    );

    expect(openHtml).toContain('role="menu"');
    expect(openHtml).toContain("Hide this notification");
    expect(openHtml).toContain("Turn off all from Hubli Bites");
    expect(openHtml).toContain("lucide-eye-off");
    expect(openHtml).toContain("lucide-bell-off");
  });

  it("hides Turn off all option when notification has no channel, and omits thumbnail for subscriptions", () => {
    const subNoChannelHtml = renderToStaticMarkup(
      createElement(NotificationItemRow, {
        item: {
          ...BASE_ITEM,
          type: "subscription",
          actorChannelId: null,
          channelId: "ch-own",
          videoThumbnailUrl: "https://thumb.example/should-not-show.jpg",
        },
        defaultMenuOpen: true,
      }),
    );

    expect(subNoChannelHtml).toContain("Hide this notification");
    expect(subNoChannelHtml).not.toContain("Turn off all from");
    expect(subNoChannelHtml).not.toContain("should-not-show.jpg");
  });

  it("renders channel_update rows with channel avatar, message, mute menu, and no video thumbnail", () => {
    const html = renderToStaticMarkup(
      createElement(NotificationItemRow, {
        item: {
          ...BASE_ITEM,
          type: "channel_update",
          message: "New Hubli street food vlog dropping tonight!",
          videoId: null,
          videoTitle: null,
          videoThumbnailUrl: "https://thumb.example/should-not-show.jpg",
          targetUrl: "/channel/hublibites",
          actorChannelId: "ch-actor-1",
          channelId: "ch-actor-1",
        },
        defaultMenuOpen: true,
      }),
    );

    expect(html).toContain("Hubli Bites");
    expect(html).toContain("New Hubli street food vlog dropping tonight!");
    expect(html).toContain('href="/channel/hublibites"');
    expect(html).toContain("Hide this notification");
    expect(html).toContain("Turn off all from Hubli Bites");
    expect(html).not.toContain("should-not-show.jpg");
  });
});
