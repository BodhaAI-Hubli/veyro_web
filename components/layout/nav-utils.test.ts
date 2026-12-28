import { describe, expect, it, vi } from "vitest";
import {
  getDrawerScrimClassName,
  getMobileBottomNavVisibility,
  handleDrawerKeyDown,
  isOverlaySidebarRoute,
  isSidebarLinkActive,
  lockDocumentScrollWithoutShift,
  shouldUseDrawerScrimBlur,
} from "./nav-utils";

describe("components/layout/nav-utils", () => {
  it("matches root and studio routes strictly without false positives", () => {
    expect(isSidebarLinkActive("/", "/")).toBe(true);
    expect(isSidebarLinkActive("/watch/123", "/")).toBe(false);
    expect(isSidebarLinkActive("/studio", "/studio")).toBe(true);
    expect(isSidebarLinkActive("/studio/videos", "/studio")).toBe(false);
    expect(isSidebarLinkActive("/studio/videos", "/studio/videos")).toBe(true);
    expect(isSidebarLinkActive("/studio/upload/draft", "/studio/upload")).toBe(
      true,
    );
  });

  it("does not highlight query-filtered discover links via pathname alone", () => {
    expect(isSidebarLinkActive("/explore", "/explore")).toBe(true);
    expect(isSidebarLinkActive("/explore", "/explore?language=kn")).toBe(false);
  });

  it("identifies overlay-only sidebar routes cleanly", () => {
    expect(isOverlaySidebarRoute("/watch/11111111-1111-4111-8111-111111111111")).toBe(
      true,
    );
    expect(isOverlaySidebarRoute("/watch/demo")).toBe(true);
    expect(isOverlaySidebarRoute("/")).toBe(false);
    expect(isOverlaySidebarRoute("/local")).toBe(false);
    expect(isOverlaySidebarRoute("/shorts")).toBe(true);
    expect(
      isOverlaySidebarRoute("/shorts/11111111-1111-4111-8111-111111111111"),
    ).toBe(true);
    expect(isOverlaySidebarRoute("/studio/videos")).toBe(false);
    expect(isOverlaySidebarRoute(null)).toBe(false);
  });

  it("hides mobile bottom navigation on /watch/ and /shorts routes only", () => {
    expect(
      getMobileBottomNavVisibility("/watch/11111111-1111-4111-8111-111111111111"),
    ).toBe("hidden");
    expect(getMobileBottomNavVisibility("/shorts")).toBe("hidden");
    expect(
      getMobileBottomNavVisibility("/shorts/11111111-1111-4111-8111-111111111111"),
    ).toBe("hidden");
    expect(getMobileBottomNavVisibility("/")).toBe("visible");
    expect(getMobileBottomNavVisibility("/local")).toBe("visible");
    expect(getMobileBottomNavVisibility("/you")).toBe("visible");
    expect(getMobileBottomNavVisibility("/subscriptions")).toBe("visible");
    expect(getMobileBottomNavVisibility("/library")).toBe("visible");
    expect(getMobileBottomNavVisibility("/history")).toBe("visible");
  });

  it("disables drawer scrim blur under Data Saver, reduced transparency, or unsupported CSS", () => {
    expect(
      shouldUseDrawerScrimBlur({
        supportsBackdropFilter: true,
        saveData: false,
        appDataSaver: false,
        prefersReducedTransparency: false,
      }),
    ).toBe(true);

    expect(
      shouldUseDrawerScrimBlur({
        supportsBackdropFilter: true,
        saveData: true,
        appDataSaver: false,
        prefersReducedTransparency: false,
      }),
    ).toBe(false);

    expect(
      shouldUseDrawerScrimBlur({
        supportsBackdropFilter: true,
        saveData: false,
        appDataSaver: true,
        prefersReducedTransparency: false,
      }),
    ).toBe(false);

    expect(
      shouldUseDrawerScrimBlur({
        supportsBackdropFilter: true,
        saveData: false,
        appDataSaver: false,
        prefersReducedTransparency: true,
      }),
    ).toBe(false);

    expect(
      shouldUseDrawerScrimBlur({
        supportsBackdropFilter: false,
        saveData: false,
        appDataSaver: false,
        prefersReducedTransparency: false,
      }),
    ).toBe(false);

    expect(getDrawerScrimClassName(true)).toContain("backdrop-blur-[5px]");
    expect(getDrawerScrimClassName(false)).not.toContain("backdrop-blur");
    expect(getDrawerScrimClassName(false)).toContain("bg-black/75");
  });

  it("handles Escape close and Tab focus trapping inside the drawer", () => {
    const first = { focus: vi.fn() };
    const middle = { focus: vi.fn() };
    const last = { focus: vi.fn() };
    const onEscape = vi.fn();

    const escEvent = {
      key: "Escape",
      shiftKey: false,
      preventDefault: vi.fn(),
    };
    handleDrawerKeyDown(escEvent, [first, middle, last], middle, onEscape);
    expect(escEvent.preventDefault).toHaveBeenCalledTimes(1);
    expect(onEscape).toHaveBeenCalledTimes(1);

    // Tab on last element wraps to first
    const tabLast = { key: "Tab", shiftKey: false, preventDefault: vi.fn() };
    handleDrawerKeyDown(tabLast, [first, middle, last], last, onEscape);
    expect(tabLast.preventDefault).toHaveBeenCalledTimes(1);
    expect(first.focus).toHaveBeenCalledTimes(1);

    // Shift+Tab on first element wraps to last
    const shiftTabFirst = { key: "Tab", shiftKey: true, preventDefault: vi.fn() };
    handleDrawerKeyDown(shiftTabFirst, [first, middle, last], first, onEscape);
    expect(shiftTabFirst.preventDefault).toHaveBeenCalledTimes(1);
    expect(last.focus).toHaveBeenCalledTimes(1);
  });

  it("locks body scroll without scrollbar layout jump and restores prior styles", () => {
    const mockDoc = {
      documentElement: { clientWidth: 1008 },
      body: { style: { overflow: "auto", paddingRight: "0px" } },
    } as unknown as Pick<Document, "documentElement" | "body">;
    const mockWin = { innerWidth: 1024 } as Pick<Window, "innerWidth">;

    const unlock = lockDocumentScrollWithoutShift(mockDoc, mockWin);
    expect(mockDoc.body.style.overflow).toBe("hidden");
    expect(mockDoc.body.style.paddingRight).toBe("16px");

    unlock();
    expect(mockDoc.body.style.overflow).toBe("auto");
    expect(mockDoc.body.style.paddingRight).toBe("0px");
  });
});
