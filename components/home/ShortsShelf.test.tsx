import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FeedVideo } from "@/features/videos";
import ShortsShelf from "./ShortsShelf";

describe("components/home/ShortsShelf", () => {
  it("renders valid UUID Shorts with 9:16 links and duration badges, and ignores invalid IDs", () => {
    const base: Omit<FeedVideo, "id" | "title"> = {
      status: "ready",
      visibility: "public",
      description: null,
      category: "Music",
      language: "Kannada",
      tags: null,
      thumbnail_url: null,
      duration_seconds: 38,
      is_short: true,
      created_at: "2026-12-18T10:00:00.000Z",
      view_count: 1200,
      like_count: 50,
      channels: null,
    };

    const html = renderToStaticMarkup(
      <ShortsShelf
        shorts={[
          {
            ...base,
            id: "11111111-1111-4111-8111-111111111111",
            title: "Valid Short",
          },
          {
            ...base,
            id: "invalid-id",
            title: "Invalid Short",
            duration_seconds: null,
          },
        ]}
      />,
    );

    expect(html).toContain(
      'href="/shorts?v=11111111-1111-4111-8111-111111111111"',
    );
    expect(html).toContain("0:38");
    expect(html).not.toContain("Invalid Short");
  });
});
