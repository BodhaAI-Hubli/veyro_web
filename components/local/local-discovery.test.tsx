import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

import VideoCard from "@/components/home/VideoCard";
import NearYouShelf from "@/components/local/NearYouShelf";
import type { FeedVideo, GetLocalFeedResult } from "@/features/videos";

const sampleVideo: FeedVideo = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Morning coffee in Chikkamagaluru",
  status: "ready",
  visibility: "public",
  description: "",
  category: "Travel",
  language: "Kannada",
  region: "chikkamagaluru",
  tags: [],
  thumbnail_url: null,
  created_at: "2026-12-20T09:00:00.000Z",
  view_count: 1200,
  like_count: 50,
  channels: {
    channel_name: "Malnad Lens",
    handle: "malnadlens",
    avatar_url: null,
  },
};

describe("Local discovery SSR components", () => {
  it("renders specific area indicator and Short badge/link on VideoCard in single-city mode", () => {
    const html = renderToStaticMarkup(
      <VideoCard video={{ ...sampleVideo, area: "vidyanagar" }} />,
    );
    expect(html).toContain("Vidyanagar");
    expect(html).toContain("Kannada");

    const shortHtml = renderToStaticMarkup(
      <VideoCard
        video={{
          ...sampleVideo,
          is_short: true,
          region: "dharwad",
          area: "keshwapur",
        }}
      />,
    );
    expect(shortHtml).toContain("Short");
    expect(shortHtml).toContain("Keshwapur");
    expect(shortHtml).toContain("/shorts/11111111-1111-4111-8111-111111111111");
  });

  it("renders compact choose-district prompt when viewer region is unset", () => {
    const html = renderToStaticMarkup(<NearYouShelf region={null} result={null} />);
    expect(html).toContain("Near you in Karnataka");
    expect(html).toContain("Choose your district");
    expect(html).toContain("Use my location");
  });

  it("renders Near you shelf with regular videos and excludes Shorts from the 16:9 regional row", () => {
    const result: GetLocalFeedResult = {
      region: "chikkamagaluru",
      videos: [
        { ...sampleVideo, localTier: "district" },
        {
          ...sampleVideo,
          id: "22222222-2222-4222-8222-222222222222",
          title: "Vertical District Short",
          is_short: true,
          localTier: "district",
        },
      ],
      hasMore: false,
      loadError: false,
      tierCounts: { district: 2, neighbor: 0, karnataka: 0 },
    };

    const html = renderToStaticMarkup(
      <NearYouShelf region="chikkamagaluru" result={result} />,
    );
    expect(html).toContain("Happening in Chikkamagaluru");
    expect(html).toContain("LOCAL");
    expect(html).toContain("Morning coffee in Chikkamagaluru");
    expect(html).not.toContain("Vertical District Short");
  });
});
