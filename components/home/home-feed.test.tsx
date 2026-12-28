import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { FeedVideo } from "@/features/videos";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

import CategoryFilter, { buildHomeCategories } from "./CategoryFilter";
import VideoCard from "./VideoCard";
import VideoGrid from "./VideoGrid";
import NearYouShelf from "@/components/local/NearYouShelf";

function makeVideo(id: string, overrides: Partial<FeedVideo> = {}): FeedVideo {
  return {
    id,
    channel_id: "ch-1",
    title: `Title ${id}`,
    status: "ready",
    visibility: "public",
    description: null,
    category: "Tech",
    language: "Kannada",
    region: "dharwad",
    tags: null,
    thumbnail_url: null,
    duration_seconds: 125,
    is_short: false,
    created_at: "2026-12-20T10:00:00.000Z",
    view_count: 1500,
    like_count: 25,
    channels: {
      channel_name: "Hubli Makers",
      handle: "hublimakers",
      avatar_url: null,
    },
    ...overrides,
  };
}

describe("Home feed components", () => {
  it("omits Live chip and Trending in {district} in single-city Hubli-Dharwad mode", () => {
    const withoutRegion = buildHomeCategories(null);
    expect(withoutRegion).not.toContain("Live");
    expect(withoutRegion.some((chip) => chip.startsWith("Trending in "))).toBe(
      false,
    );

    const withRegion = buildHomeCategories("Dharwad");
    expect(withRegion).not.toContain("Live");
    expect(withRegion.some((chip) => chip.startsWith("Trending in "))).toBe(
      false,
    );

    const html = renderToStaticMarkup(
      <CategoryFilter
        activeCategory="All"
        onCategoryChange={() => undefined}
        districtName="Dharwad"
      />,
    );
    expect(html).not.toContain("Trending in Dharwad");
    expect(html).not.toContain(">Live<");
    expect(html).not.toContain(">Following<");
    expect(html).toContain("h-8 shrink-0 rounded-lg");

    const signedInHtml = renderToStaticMarkup(
      <CategoryFilter
        activeCategory="All"
        onCategoryChange={() => undefined}
        districtName="Dharwad"
        isSignedIn
      />,
    );
    expect(signedInHtml).toContain(">Following<");
  });

  it("renders duration badge, 3-dot actions menu, and specific area indicator on VideoCard", () => {
    const withDuration = renderToStaticMarkup(
      <VideoCard
        video={makeVideo("11111111-1111-4111-8111-111111111111", {
          duration_seconds: 125,
          region: "dharwad",
          area: "vidyanagar",
        })}
      />,
    );
    expect(withDuration).toContain("2:05");
    expect(withDuration).toContain("rounded-xl");
    expect(withDuration).toContain("More actions for Title 11111111-1111-4111-8111-111111111111");
    expect(withDuration).toContain('aria-label="Vidyanagar"');

    const cityOnlyRegion = renderToStaticMarkup(
      <VideoCard
        video={makeVideo("22222222-2222-4222-8222-222222222222", {
          duration_seconds: null,
          region: "dharwad",
          area: null,
        })}
      />,
    );
    expect(cityOnlyRegion).not.toContain("tabular-nums");
    expect(cityOnlyRegion).not.toContain("2:05");
    expect(cityOnlyRegion).not.toContain("Local ·");
  });

  it("renders Happening in {district} only when region is chosen, with See all and gentle prompt below 3 cards", () => {
    const oneVideoHtml = renderToStaticMarkup(
      <NearYouShelf
        region="dharwad"
        result={{
          region: "dharwad",
          hasMore: false,
          loadError: false,
          tierCounts: { district: 1, neighbor: 0, karnataka: 0 },
          videos: [
            {
              ...makeVideo("11111111-1111-4111-8111-111111111111"),
              localTier: "district",
            },
            {
              ...makeVideo("22222222-2222-4222-8222-222222222222", {
                is_short: true,
                title: "Leaked Short",
              }),
              localTier: "district",
            },
          ],
        }}
      />,
    );
    expect(oneVideoHtml).toContain("Happening in Dharwad");
    expect(oneVideoHtml).toContain("LOCAL");
    expect(oneVideoHtml).toContain("See all");
    expect(oneVideoHtml).toContain('href="/local?region=dharwad"');
    expect(oneVideoHtml).toContain("More videos from Dharwad");
    expect(oneVideoHtml).not.toContain("Leaked Short");
  });

  it("renders Home sections in exact order and excludes Shorts/private/unlisted from video grids", () => {
    const recVideo = makeVideo("11111111-1111-4111-8111-111111111111", {
      title: "Recommended Video",
    });
    const privateLeak = makeVideo("22222222-2222-4222-8222-222222222222", {
      title: "Private Video Leak",
      visibility: "private",
    });
    const unlistedLeak = makeVideo("33333333-3333-4333-8333-333333333333", {
      title: "Unlisted Video Leak",
      visibility: "unlisted",
    });
    const shortLeak = makeVideo("44444444-4444-4444-8444-444444444444", {
      title: "Short Video Leak",
      is_short: true,
    });
    const shelfShort = makeVideo("55555555-5555-4555-8555-555555555555", {
      title: "Shelf Short Item",
      is_short: true,
    });
    const latestVideo = makeVideo("66666666-6666-4666-8666-666666666666", {
      title: "Latest Video Item",
    });

    const html = renderToStaticMarkup(
      <VideoGrid
        videos={[recVideo, privateLeak, unlistedLeak, shortLeak]}
        latestVideos={[latestVideo, privateLeak, shortLeak]}
        latestHasMore={true}
        shorts={[shelfShort]}
        recommendedSubtitle="Recent uploads picked by region, language, and freshness"
        nearYouSlot={
          <section aria-label="Happening in Dharwad">
            <h2>Happening in Dharwad</h2>
          </section>
        }
        initialRegionSlug="dharwad"
      />,
    );

    expect(html).not.toContain("Private Video Leak");
    expect(html).not.toContain("Unlisted Video Leak");
    expect(html).not.toContain("Short Video Leak");
    expect(html).toContain("Recommended Video");
    expect(html).toContain("Shelf Short Item");
    expect(html).toContain("Latest Video Item");
    expect(html).toContain("Load more");
    expect(html).toContain("gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3");

    const posNear = html.indexOf("Happening in Dharwad");
    const posRecommended = html.indexOf("Recommended for you");
    const posShorts = html.indexOf("Veyro Shorts");
    const posLatest = html.indexOf('aria-label="Latest videos"');

    // In single-city Hubli-Dharwad launch mode, Happening in {district} is hidden on Home
    expect(posNear).toBe(-1);
    expect(posRecommended).toBeGreaterThan(-1);
    expect(posShorts).toBeGreaterThan(posRecommended);
    expect(posLatest).toBeGreaterThan(posShorts);
  });

  it("renders empty and error states cleanly without fake items", () => {
    const emptyHtml = renderToStaticMarkup(
      <VideoGrid videos={[]} latestVideos={[]} shorts={[]} />,
    );
    expect(emptyHtml).toContain("No videos available yet");
    expect(emptyHtml).toContain("No latest videos yet");

    const errorHtml = renderToStaticMarkup(
      <VideoGrid videos={[]} latestVideos={[]} shorts={[]} loadError={true} />,
    );
    expect(errorHtml).toContain("Unable to load recommendations");
    expect(errorHtml).toContain("Unable to load latest videos");
  });
});
