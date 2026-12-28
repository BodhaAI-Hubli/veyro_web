import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const { mockUsePathname, mockGetViewerSubscriptionSummary, mockUseUser } = vi.hoisted(() => ({
  mockUsePathname: vi.fn(() => "/"),
  mockGetViewerSubscriptionSummary: vi.fn(),
  mockUseUser: vi.fn<() => { isLoaded: boolean; isSignedIn: boolean; user: { imageUrl: string | null } | null }>(() => ({
    isLoaded: true,
    isSignedIn: true,
    user: { imageUrl: null },
  })),
}));

vi.mock("@clerk/nextjs", () => ({
  useUser: mockUseUser,
  useClerk: () => ({ signOut: vi.fn() }),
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
import MobileBottomNav from "./MobileBottomNav";
import ProfileMenuPanel from "./ProfileMenuPanel";
import Sidebar from "./Sidebar";
import SidebarSubscriptions from "./SidebarSubscriptions";
import SidebarWatchLaterCount from "./SidebarWatchLaterCount";

describe("Overlay Sidebar on /watch/ routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("omits desktop sidebar rail on /watch/ routes and keeps lg+ overlay hamburger without district/language controls", () => {
    mockUsePathname.mockReturnValue("/watch/11111111-1111-4111-8111-111111111111");
    mockUseUser.mockReturnValue({ isLoaded: true, isSignedIn: true, user: { imageUrl: null } });

    const sidebarHtml = renderToStaticMarkup(<Sidebar />);
    expect(sidebarHtml).toBe("");

    const headerHtml = renderToStaticMarkup(<Header />);
    expect(headerHtml).toContain("hidden shrink-0 lg:flex");
    expect(headerHtml).toContain('aria-controls="veyro-nav-drawer"');
    expect(headerHtml).toContain('aria-label="Open navigation menu"');
    expect(headerHtml).toContain('aria-expanded="false"');
    expect(headerHtml).not.toContain('aria-label="Collapse sidebar"');
    expect(headerHtml).not.toContain("header-region-chip");
    expect(headerHtml).not.toContain("Select language");
    expect(headerHtml).toContain("h-14");
    expect(headerHtml).toContain("lg:h-header");
  });

  it("shows no hamburger below lg, Sign in when signed out, and unread badge only for real counts > 0", async () => {
    const { default: RealNotificationsMenu } = await vi.importActual<
      typeof import("./NotificationsMenu")
    >("./NotificationsMenu");

    mockUsePathname.mockReturnValue("/");
    mockUseUser.mockReturnValue({ isLoaded: true, isSignedIn: false, user: null });

    const sidebarHtml = renderToStaticMarkup(<Sidebar />);
    expect(sidebarHtml).toContain("w-sidebar");
    expect(sidebarHtml).toContain('aria-label="Collapse sidebar"');

    const collapsedHomeHtml = renderToStaticMarkup(<Sidebar defaultCollapsed />);
    expect(collapsedHomeHtml).toContain("w-[72px]");
    expect(collapsedHomeHtml).toContain('aria-label="Expand sidebar"');
    expect(collapsedHomeHtml).toContain("text-[10px]");
    expect(collapsedHomeHtml).toContain(">Home<");
    expect(collapsedHomeHtml).toContain(">Shorts<");
    expect(collapsedHomeHtml).toContain(">Explore<");
    expect(collapsedHomeHtml).toContain(">Subscriptions<");
    expect(collapsedHomeHtml).toContain(">You<");

    const signedOutHeader = renderToStaticMarkup(<Header />);
    expect(signedOutHeader).toContain("hidden shrink-0 lg:flex");
    expect(signedOutHeader).toContain('aria-label="Collapse sidebar"');
    expect(signedOutHeader).toContain('href="/sign-in"');
    expect(signedOutHeader).not.toContain("header-region-chip");
    expect(signedOutHeader).not.toContain("Select language");

    // Notifications badge only renders for real count > 0
    expect(renderToStaticMarkup(<RealNotificationsMenu />)).not.toContain(
      "notifications-unread-badge",
    );
    expect(
      renderToStaticMarkup(<RealNotificationsMenu unreadCount={0} />),
    ).not.toContain("notifications-unread-badge");
    expect(
      renderToStaticMarkup(<RealNotificationsMenu unreadCount={3} />),
    ).toContain("notifications-unread-badge");

    // Bottom navigation hidden on /watch/ & /shorts, visible on / with 5 real links
    mockUsePathname.mockReturnValue("/watch/11111111-1111-4111-8111-111111111111");
    expect(renderToStaticMarkup(<MobileBottomNav />)).toBe("");

    mockUsePathname.mockReturnValue("/shorts");
    expect(renderToStaticMarkup(<MobileBottomNav />)).toBe("");

    mockUsePathname.mockReturnValue("/");
    const navHtml = renderToStaticMarkup(<MobileBottomNav />);
    expect(navHtml).toContain('href="/"');
    expect(navHtml).toContain('href="/shorts"');
    expect(navHtml).toContain('href="/explore"');
    expect(navHtml).toContain('href="/you"');
    expect(navHtml).toContain('aria-label="Create content"');
    expect(navHtml).toContain('aria-current="page"');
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
