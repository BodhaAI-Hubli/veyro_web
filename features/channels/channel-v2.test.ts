import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/cache", () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}));
vi.mock("@/lib/supabase/public", () => ({
  publicSupabase: { from: vi.fn() },
}));

import ChannelHeader from "@/components/channels/ChannelHeader";
import {
  escapeChannelSearchTerm,
  formatJoinedDate,
  normalizeChannelTab,
  normalizeChannelVideoSort,
} from "./channel-v2";

describe("channel v2 helpers & header", () => {
  it("normalizes tab and sort query parameters safely", () => {
    expect(normalizeChannelTab(undefined)).toBe("home");
    expect(normalizeChannelTab("VIDEOS")).toBe("videos");
    expect(normalizeChannelTab(["shorts", "about"])).toBe("shorts");
    expect(normalizeChannelTab("about")).toBe("about");
    expect(normalizeChannelTab("playlists")).toBe("home");

    expect(normalizeChannelVideoSort(undefined)).toBe("latest");
    expect(normalizeChannelVideoSort("popular")).toBe("popular");
    expect(normalizeChannelVideoSort("OLDEST")).toBe("oldest");
    expect(normalizeChannelVideoSort("random")).toBe("latest");
  });

  it("escapes LIKE wildcards and formats joined dates deterministically", () => {
    expect(escapeChannelSearchTerm("100%_hubli\\test")).toBe(
      "100\\%\\_hubli\\\\test",
    );
    expect(formatJoinedDate("2026-12-01T00:00:00.000Z")).toContain("2026");
    expect(formatJoinedDate("invalid-date")).toBeNull();
    expect(formatJoinedDate(null)).toBeNull();
  });

  it("renders Local creator badge strictly when is_verified_local is true", () => {
    const baseChannel = {
      id: "ch-1",
      profile_id: "p-1",
      channel_name: "Hubli Bites",
      handle: "hublibites",
      description: "Street food stories",
      avatar_url: null,
      banner_url: null,
      subscriber_count: 150,
      area: "gokul-road",
    };

    const unverifiedHtml = renderToStaticMarkup(
      createElement(ChannelHeader, {
        channel: { ...baseChannel, is_verified_local: false },
        stats: { videoCount: 4, shortCount: 2, totalViews: 1200 },
        subscribeSlot: createElement("button", { type: "button" }, "Subscribe"),
      }),
    );
    expect(unverifiedHtml).not.toContain("Local creator");
    expect(unverifiedHtml).toContain("Gokul Road");
    expect(unverifiedHtml).toContain("6 videos");

    const verifiedHtml = renderToStaticMarkup(
      createElement(ChannelHeader, {
        channel: { ...baseChannel, is_verified_local: true },
        stats: { videoCount: 1, shortCount: 0, totalViews: 10 },
        subscribeSlot: createElement("button", { type: "button" }, "Subscribe"),
      }),
    );
    expect(verifiedHtml).toContain("Local creator");
    expect(verifiedHtml).toContain("1 video");
  });
});
