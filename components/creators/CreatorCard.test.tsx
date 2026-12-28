import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CreatorDirectoryItem } from "@/features/channels/types";
import CreatorCard from "./CreatorCard";

function makeCreator(
  overrides: Partial<CreatorDirectoryItem> = {},
): CreatorDirectoryItem {
  return {
    id: "ch-1",
    channel_name: "Dharwad Kitchen",
    handle: "dharwadkitchen",
    description: "Home recipes and street food tours across the twin cities.",
    avatar_url: null,
    subscriber_count: 1200,
    area: "saptapur",
    primary_category: "food-street-eats",
    is_verified_local: false,
    is_featured: false,
    featured_note: null,
    readyVideoCount: 7,
    ...overrides,
  };
}

describe("CreatorCard", () => {
  it("hides Local creator badge and featured note when flags are false", () => {
    const html = renderToStaticMarkup(
      <CreatorCard
        creator={makeCreator({
          is_verified_local: false,
          is_featured: false,
          featured_note: "Should not appear",
        })}
        featured
      />,
    );

    expect(html).toContain('href="/channel/dharwadkitchen"');
    expect(html).toContain("Dharwad Kitchen");
    expect(html).toContain("@dharwadkitchen");
    expect(html).toContain("Saptapur");
    expect(html).toContain("Food &amp; Street Eats");
    expect(html).toContain("1.2K subscribers");
    expect(html).toContain("7 videos");
    expect(html).not.toContain("Local creator");
    expect(html).not.toContain("Should not appear");
  });

  it("renders Local creator badge only when is_verified_local is true", () => {
    const html = renderToStaticMarkup(
      <CreatorCard creator={makeCreator({ is_verified_local: true })} />,
    );

    expect(html).toContain("Local creator");
  });

  it("renders featured_note only for featured cards with real note text", () => {
    const featuredHtml = renderToStaticMarkup(
      <CreatorCard
        creator={makeCreator({
          is_featured: true,
          featured_note: "Fresh morning food walk series from Saptapur.",
        })}
        featured
      />,
    );
    expect(featuredHtml).toContain(
      "Fresh morning food walk series from Saptapur.",
    );

    const standardHtml = renderToStaticMarkup(
      <CreatorCard
        creator={makeCreator({
          is_featured: true,
          featured_note: "Fresh morning food walk series from Saptapur.",
        })}
      />,
    );
    expect(standardHtml).not.toContain(
      "Fresh morning food walk series from Saptapur.",
    );
  });

  it("uses singular labels for 1 subscriber and 1 video and omits unset area/category", () => {
    const html = renderToStaticMarkup(
      <CreatorCard
        creator={makeCreator({
          subscriber_count: 1,
          readyVideoCount: 1,
          area: null,
          primary_category: null,
        })}
      />,
    );

    expect(html).toContain("1 subscriber");
    expect(html).not.toContain("1 subscribers");
    expect(html).toContain("1 video");
    expect(html).not.toContain("1 videos");
  });
});
