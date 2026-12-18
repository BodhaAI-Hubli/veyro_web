import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FeedVideo } from "@/features/videos";
import SubscriptionListRow from "./SubscriptionListRow";

describe("components/channels/SubscriptionListRow", () => {
  it("renders YouTube list row with thumbnail, title, views, channel link, and snippet", () => {
    const video: FeedVideo = {
      id: "11111111-1111-4111-8111-111111111111",
      title: "Kannada Acoustic Session",
      description: "Live unplugged session recorded in Bengaluru.",
      category: "Music",
      language: "Kannada",
      tags: ["music"],
      thumbnail_url: "https://cdn.example/thumb.jpg",
      created_at: "2026-12-10T10:00:00.000Z",
      view_count: 1500,
      like_count: 80,
      channels: {
        channel_name: "Namma Music",
        handle: "nammamusic",
        avatar_url: null,
      },
    };

    const html = renderToStaticMarkup(<SubscriptionListRow video={video} />);

    expect(html).toContain('href="/watch/11111111-1111-4111-8111-111111111111"');
    expect(html).toContain("Kannada Acoustic Session");
    expect(html).toContain("1.5K views");
    expect(html).toContain('href="/channel/nammamusic"');
    expect(html).toContain("Namma Music");
    expect(html).toContain("Live unplugged session recorded in Bengaluru.");
  });
});
