import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const { mockUsePathname, mockGetViewerSubscriptionSummary } = vi.hoisted(() => ({
  mockUsePathname: vi.fn(() => "/"),
  mockGetViewerSubscriptionSummary: vi.fn(),
}));

vi.mock("@/features/channels/subscriptions", () => ({
  getViewerSubscriptionSummary: mockGetViewerSubscriptionSummary,
}));

vi.mock("next/navigation", () => ({
  usePathname: mockUsePathname,
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("./HeaderSearch", () => ({
  default: () => <div data-testid="header-search" />,
}));

vi.mock("./MobileSearchBar", () => ({
  default: () => <div data-testid="mobile-search" />,
}));

vi.mock("./CreateMenu", () => ({
  default: () => <div data-testid="create-menu" />,
}));

vi.mock("./NotificationsMenu", () => ({
  default: () => <div data-testid="notifications-menu" />,
}));

vi.mock("./ProfileMenu", () => ({
  default: () => <div data-testid="profile-menu" />,
}));

vi.mock("@/components/local/HeaderRegionChip", () => ({
  default: () => <div data-testid="header-region-chip" />,
}));

import Header from "./Header";
import ProfileMenuPanel from "./ProfileMenuPanel";
import Sidebar from "./Sidebar";
import SidebarSubscriptions from "./SidebarSubscriptions";
import SidebarWatchLaterCount from "./SidebarWatchLaterCount";

describe("Overlay Sidebar on /watch/ routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("omits desktop sidebar rail and desktop collapse button on /watch/ routes while keeping single overlay hamburger", () => {
    mockUsePathname.mockReturnValue("/watch/11111111-1111-4111-8111-111111111111");

    const sidebarHtml = renderToStaticMarkup(<Sidebar />);
    expect(sidebarHtml).toBe("");

    const headerHtml = renderToStaticMarkup(<Header />);
    expect(headerHtml).toContain('aria-controls="veyro-nav-drawer"');
    expect(headerHtml).toContain('aria-label="Open navigation menu"');
    expect(headerHtml).toContain('aria-expanded="false"');
    expect(headerHtml).not.toContain('aria-label="Collapse sidebar"');
    expect(headerHtml).toContain("h-header");
  });

  it("keeps collapsible desktop sidebar and responsive header buttons on non-watch routes", () => {
    mockUsePathname.mockReturnValue("/");

    const sidebarHtml = renderToStaticMarkup(<Sidebar />);
    expect(sidebarHtml).toContain("w-sidebar");
    expect(sidebarHtml).toContain('aria-label="Collapse sidebar"');

    const collapsedHomeHtml = renderToStaticMarkup(<Sidebar defaultCollapsed />);
    expect(collapsedHomeHtml).toContain("w-[72px]");
    expect(collapsedHomeHtml).toContain('aria-label="Expand sidebar"');
    expect(collapsedHomeHtml).toContain("text-[10px]");
    expect(collapsedHomeHtml).toContain(">Home<");
    expect(collapsedHomeHtml).toContain(">Shorts<");
    expect(collapsedHomeHtml).toContain(">Local<");
    expect(collapsedHomeHtml).toContain(">Subscriptions<");
    expect(collapsedHomeHtml).toContain(">You<");

    const headerHtml = renderToStaticMarkup(<Header />);
    expect(headerHtml).toContain('aria-controls="veyro-nav-drawer"');
    expect(headerHtml).toContain('aria-label="Collapse sidebar"');
    expect(headerHtml).toContain("h-header");
  });

  it("includes History, Watch later, and Liked videos links and omits unbuilt items in Sidebar and You menu", () => {
    mockUsePathname.mockReturnValue("/");

    const sidebarHtml = renderToStaticMarkup(<Sidebar />);
    expect(sidebarHtml).toContain('href="/history"');
    expect(sidebarHtml).toContain('href="/library"');
    expect(sidebarHtml).toContain('href="/library/liked"');
    expect(sidebarHtml).not.toContain("Playlists");
    expect(sidebarHtml).not.toContain("Downloads");
    expect(sidebarHtml).not.toContain("bg-[#FFA502]");

    const menuHtml = renderToStaticMarkup(
      <ProfileMenuPanel
        displayName="Karthik"
        email="k@veyro.test"
        username="karthik"
        avatar={null}
        confirmSignOut={false}
        signingOut={false}
        dataSaver={false}
        onClose={() => undefined}
        onConfirmSignOut={() => undefined}
        onSignOut={() => undefined}
        onToggleDataSaver={() => undefined}
      />,
    );
    expect(menuHtml).toContain('href="/history"');
    expect(menuHtml).toContain('href="/library"');
    expect(menuHtml).toContain('href="/library/liked"');
    expect(menuHtml).not.toContain("Playlists");
    expect(menuHtml).not.toContain("Downloads");
  });

  it("hides Watch later badge when signed out and displays real count when signed in", async () => {
    mockGetViewerSubscriptionSummary.mockResolvedValueOnce({
      isSignedIn: false,
      channels: [],
      allChannelIds: [],
      watchLaterCount: 0,
      loadError: false,
    });
    expect(await SidebarWatchLaterCount()).toBeNull();

    mockGetViewerSubscriptionSummary.mockResolvedValueOnce({
      isSignedIn: true,
      channels: [],
      allChannelIds: [],
      watchLaterCount: 14,
      loadError: false,
    });
    const badgeNode = await SidebarWatchLaterCount();
    const badgeHtml = renderToStaticMarkup(badgeNode);
    expect(badgeHtml).toContain("14");
  });

  it("hides subscribed channels list when signed out and shows up to 5 + Show more when signed in", async () => {
    mockGetViewerSubscriptionSummary.mockResolvedValue({
      isSignedIn: false,
      channels: [],
      allChannelIds: [],
      loadError: false,
    });
    expect(await SidebarSubscriptions()).toBeNull();

    mockGetViewerSubscriptionSummary.mockResolvedValue({
      isSignedIn: true,
      channels: [
        {
          id: "ch-1",
          channel_name: "Dharwad Tech",
          handle: "dharwadtech",
          avatar_url: null,
          subscriber_count: 100,
          subscribed_at: "2026-12-20T00:00:00.000Z",
        },
        {
          id: "ch-2",
          channel_name: "Kannada Hub",
          handle: "kannahub",
          avatar_url: null,
          subscriber_count: 50,
          subscribed_at: "2026-12-19T00:00:00.000Z",
        },
      ],
      allChannelIds: ["ch-1", "ch-2"],
      loadError: false,
    });

    const node = await SidebarSubscriptions();
    const html = renderToStaticMarkup(node);
    expect(html).toContain("Subscriptions");
    expect(html).toContain("Dharwad Tech");
    expect(html).toContain("Kannada Hub");
    expect(html).toContain('href="/channel/dharwadtech"');
    expect(html).toContain('href="/subscriptions"');
    expect(html).toContain("Show more");
  });
});
