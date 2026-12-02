import { describe, expect, it } from "vitest";
import { isSidebarLinkActive } from "./nav-utils";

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
});
