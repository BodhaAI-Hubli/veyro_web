import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import NotificationsMenu from "./NotificationsMenu";

describe("components/layout/NotificationsMenu", () => {
  it("renders responsive CSS mobile link (md:hidden) and desktop button (hidden md:inline-flex) without hydration mismatch", () => {
    const html = renderToStaticMarkup(
      createElement(NotificationsMenu, { unreadCount: 0 }),
    );
    expect(html).toContain('href="/notifications"');
    expect(html).toContain("md:hidden");
    expect(html).toContain("hidden");
    expect(html).toContain("md:inline-flex");
    expect(html).not.toContain('data-testid="notifications-unread-badge"');
  });

  it("renders the unread badge when unreadCount > 0 and caps at 99+", () => {
    const countHtml = renderToStaticMarkup(
      createElement(NotificationsMenu, { unreadCount: 7 }),
    );
    expect(countHtml).toContain('data-testid="notifications-unread-badge"');
    expect(countHtml).toContain(">7<");
    expect(countHtml).toContain("bg-veyro-coral");

    const cappedHtml = renderToStaticMarkup(
      createElement(NotificationsMenu, { unreadCount: 150 }),
    );
    expect(cappedHtml).toContain(">99+<");
  });
});
