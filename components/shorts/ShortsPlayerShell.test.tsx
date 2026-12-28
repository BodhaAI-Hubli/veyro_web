import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ShortFeedItem } from "@/features/videos";

const { mockGetPublicShortMetadata } = vi.hoisted(() => ({
  mockGetPublicShortMetadata: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => "/shorts",
}));

vi.mock("@/features/videos/service", () => ({
  getPublicShortMetadata: mockGetPublicShortMetadata,
  getPublicShorts: vi.fn(),
}));

vi.mock("@/components/channels/SubscribeButton", () => ({
  default: () => <button type="button">Subscribe</button>,
}));

vi.mock("@/components/watch/CommentsSection", () => ({
  default: () => <section data-testid="comments" />,
}));

import ShortsPlayerShell from "./ShortsPlayerShell";
import { generateMetadata } from "@/app/shorts/[videoId]/page";

function makeShort(id: string, overrides: Partial<ShortFeedItem> = {}): ShortFeedItem {
  return {
    id,
    title: `Short ${id}`,
    status: "ready",
    visibility: "public",
    description: "Short description",
    category: "Tech",
    language: "Kannada",
    region: "dharwad",
    tags: [],
    thumbnail_url: "https://cdn.example/poster.jpg",
    created_at: "2026-12-20T00:00:00.000Z",
    view_count: 250,
    like_count: 18,
    commentCount: 4,
    commentsEnabled: true,
    likedByViewer: true,
    viewerReaction: 1,
    savedByViewer: false,
    subscribedByViewer: false,
    channelSubscriberCount: 120,
    isOwnChannel: false,
    channels: {
      channel_name: "Dharwad Creators",
      handle: "dharwad",
      avatar_url: null,
    },
    profile_id: "p1",
    channel_id: "c1",
    storage_key: `videos/p1/${id}`,
    playback_url: `https://b2.example/${id}.mp4`,
    is_short: true,
    duration_seconds: 22,
    width: 720,
    height: 1280,
    ...overrides,
  };
}

describe("ShortsPlayerShell & /shorts/[videoId] metadata", () => {
  it("renders a 3-item maximum window with strict preload rules, external rail, and zero dislike count", () => {
    const shorts = [
      makeShort("11111111-1111-4111-8111-111111111111", { area: "vidyanagar" }),
      makeShort("22222222-2222-4222-8222-222222222222", { region: null, category: null }),
      makeShort("33333333-3333-4333-8333-333333333333"),
      makeShort("44444444-4444-4444-8444-444444444444"),
    ];

    const html = renderToStaticMarkup(
      <ShortsPlayerShell
        initialShorts={shorts}
        initialPage={1}
        initialHasMore
        isSignedIn
        viewerRegion="dharwad"
      />,
    );

    // At activeIndex=0, only slots 0 (current) and 1 (next) render
    expect(html).toContain('data-short-id="11111111-1111-4111-8111-111111111111"');
    expect(html).toContain('data-short-id="22222222-2222-4222-8222-222222222222"');
    expect(html).not.toContain('data-short-id="33333333-3333-4333-8333-333333333333"');
    expect(html).not.toContain('data-short-id="44444444-4444-4444-8444-444444444444"');

    // Preload rules: current=auto, next=metadata
    expect(html).toContain('preload="auto"');
    expect(html).toContain('preload="metadata"');

    // External rail + 44px touch targets + real Saffron Gold chips + scrubber + Data Saver
    expect(html).toContain('aria-label="Short actions"');
    expect(html).toContain("md:static");
    expect(html).toContain("h-11 min-h-11");
    expect(html).toContain("Vidyanagar");
    expect(html).toContain("Tech");
    expect(html).toContain('role="slider"');
    expect(html).toContain("Toggle Data Saver mode");
    expect(html).toContain('aria-label="Previous Short"');
    expect(html).toContain('aria-label="Next Short"');
    expect(html).toContain('aria-label="More options"');

    // Dislike button present with aria-pressed, and NO dislike count displayed anywhere
    expect(html).toContain('aria-label="Dislike video"');
    expect(html).not.toMatch(/dislike[s]?\s*\d+|\d+\s*dislike/i);
  });

  it("renders an honest empty state with Create Short link when feed is empty", () => {
    const html = renderToStaticMarkup(
      <ShortsPlayerShell
        initialShorts={[]}
        initialPage={1}
        initialHasMore={false}
        isSignedIn={false}
      />,
    );
    expect(html).toContain("No Shorts yet");
    expect(html).toContain('href="/studio/upload?mode=short"');
  });

  it("generateMetadata exposes title & thumbnail for public Shorts and withholds private/missing metadata", async () => {
    mockGetPublicShortMetadata.mockResolvedValueOnce({
      id: "11111111-1111-4111-8111-111111111111",
      title: "Morning Rain in Dharwad",
      description: "Quick vertical reel",
      thumbnail_url: "https://cdn.example/short-thumb.jpg",
      visibility: "public",
    });

    const publicMeta = await generateMetadata({
      params: Promise.resolve({
        videoId: "11111111-1111-4111-8111-111111111111",
      }),
    });
    expect(publicMeta.title).toBe("Morning Rain in Dharwad · Shorts · VEYRO");
    expect(publicMeta.openGraph?.images).toEqual([
      { url: "https://cdn.example/short-thumb.jpg" },
    ]);

    mockGetPublicShortMetadata.mockResolvedValueOnce(null);
    const privateMeta = await generateMetadata({
      params: Promise.resolve({
        videoId: "99999999-9999-4999-8999-999999999999",
      }),
    });
    expect(privateMeta.title).toBe("Shorts · VEYRO");
    expect(privateMeta.openGraph).toBeUndefined();
  });
});
