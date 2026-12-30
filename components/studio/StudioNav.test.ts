import { describe, expect, it } from "vitest";
import { STUDIO_NAV_ITEMS, isStudioLinkActive } from "./StudioNav";

describe("StudioNav", () => {
  it("lists all 6 Studio sections in order", () => {
    expect(STUDIO_NAV_ITEMS.map((item) => item.label)).toEqual([
      "Dashboard",
      "Content",
      "Analytics",
      "Comments",
      "Customization",
      "Settings",
    ]);
  });

  it("matches exact Dashboard path and nested subroutes", () => {
    expect(isStudioLinkActive("/studio", "/studio", true)).toBe(true);
    expect(isStudioLinkActive("/studio/videos", "/studio", true)).toBe(false);
    expect(isStudioLinkActive("/studio/videos/123/edit", "/studio/videos", false)).toBe(true);
    expect(isStudioLinkActive("/studio/analytics", "/studio/analytics", false)).toBe(true);
  });
});
