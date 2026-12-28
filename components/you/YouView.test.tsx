import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { HistoryVideoItem } from "@/features/videos";

vi.mock("@clerk/nextjs", () => ({
  useClerk: () => ({ signOut: vi.fn() }),
}));

import { POLICY_LINKS } from "./YouControls";
import YouHistoryRow from "./YouHistoryRow";
import YouSignedOutView from "./YouSignedOutView";

function makeHistoryItem(id: string): HistoryVideoItem {
  return {
    id,
    title: `Watched ${id}`,
    status: "ready",
    visibility: "public",
    description: "",
    category: "Tech",
    language: "Kannada",
    tags: [],
    thumbnail_url: null,
    duration_seconds: 95,
    created_at: "2026-12-20T00:00:00.000Z",
    view_count: 100,
    like_count: 10,
    channels: {
      channel_name: "VEYRO Lab",
      handle: "veyrolab",
      avatar_url: null,
    },
    progress_seconds: 30,
    last_watched_at: "2026-12-25T00:00:00.000Z",
  };
}

describe("You page components & route integrity", () => {
  it("shows Sign in, Sign up, Language, Data Saver, and policies only when signed out", () => {
    const html = renderToStaticMarkup(<YouSignedOutView />);

    expect(html).toContain('href="/sign-in?redirect_url=%2Fyou"');
    expect(html).toContain('href="/sign-up?redirect_url=%2Fyou"');
    expect(html).toContain("Select language");
    expect(html).toContain("Toggle Data Saver");
    expect(html).toContain('href="/terms"');
    expect(html).toContain('href="/privacy"');

    // No library links or History row when signed out
    expect(html).not.toContain('href="/studio/videos"');
    expect(html).not.toContain('href="/library"');
    expect(html).not.toContain('href="/library/liked"');
    expect(html).not.toContain('href="/history"');
    expect(html).not.toContain('href="/subscriptions"');
    expect(html).not.toContain("Recent watch history");
    expect(html).not.toContain("Your library");
  });

  it("hides History row when empty, shows paused link when paused, and renders strip when populated", () => {
    expect(renderToStaticMarkup(<YouHistoryRow items={[]} paused={false} />)).toBe("");

    const pausedHtml = renderToStaticMarkup(
      <YouHistoryRow items={[makeHistoryItem("v1")]} paused />,
    );
    expect(pausedHtml).toContain("Watch history is paused");
    expect(pausedHtml).toContain('href="/history"');

    const populatedHtml = renderToStaticMarkup(
      <YouHistoryRow items={[makeHistoryItem("v1"), makeHistoryItem("v2")]} paused={false} />,
    );
    expect(populatedHtml).toContain("History");
    expect(populatedHtml).toContain("View all");
    expect(populatedHtml).toContain("Watched v1");
    expect(populatedHtml).toContain("1:35");
  });

  it("ensures every menu and You route resolves to an existing App Router page", () => {
    const requiredRoutes = [
      "/",
      "/shorts",
      "/explore",
      "/creators",
      "/local",
      "/you",
      "/profile",
      "/studio/videos",
      "/studio/upload",
      "/library",
      "/library/liked",
      "/history",
      "/subscriptions",
      ...POLICY_LINKS.map((item) => item.href),
    ];

    for (const route of requiredRoutes) {
      const pagePath =
        route === "/"
          ? path.join(process.cwd(), "app", "page.tsx")
          : path.join(process.cwd(), "app", ...route.slice(1).split("/"), "page.tsx");
      expect(fs.existsSync(pagePath), `Missing route page for ${route}`).toBe(true);
    }
  });
});
