import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const { mockUsePathname } = vi.hoisted(() => ({
  mockUsePathname: vi.fn(() => "/"),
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
import Sidebar from "./Sidebar";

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

    const headerHtml = renderToStaticMarkup(<Header />);
    expect(headerHtml).toContain('aria-controls="veyro-nav-drawer"');
    expect(headerHtml).toContain('aria-label="Collapse sidebar"');
    expect(headerHtml).toContain("h-header");
  });
});
