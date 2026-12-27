import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { WatchVideoData } from "@/features/videos";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/components/channels/SubscribeButton", () => ({
  default: () => <button type="button">Subscribe</button>,
}));

vi.mock("./CommentsSection", () => ({
  default: () => <section data-testid="comments" />,
}));

vi.mock("./VideoPlayer", () => ({
  default: () => <div data-testid="video-player" />,
}));

import DislikeButton from "./DislikeButton";
import SaveButton from "./SaveButton";
import WatchPlaybackShell from "./WatchPlaybackShell";

describe("Batch A watch UI controls", () => {
  it("DislikeButton renders aria-pressed and never displays any dislike count", () => {
    const html = renderToStaticMarkup(
      <DislikeButton
        videoId="11111111-1111-4111-8111-111111111111"
        isSignedIn
        reaction={-1}
        currentLikeCount={42}
        onReactionChange={() => undefined}
      />,
    );

    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain('aria-label="Remove dislike"');
    expect(html).not.toContain("42");
    expect(html).not.toMatch(/dislike[s]?\s*\d+|\d+\s*dislike/i);
  });

  it("SaveButton reflects saved and unsaved aria-pressed state", () => {
    const savedHtml = renderToStaticMarkup(
      <SaveButton
        videoId="11111111-1111-4111-8111-111111111111"
        initialSaved
        isSignedIn
      />,
    );
    expect(savedHtml).toContain("Saved");
    expect(savedHtml).toContain('aria-pressed="true"');

    const unsavedHtml = renderToStaticMarkup(
      <SaveButton
        videoId="11111111-1111-4111-8111-111111111111"
        initialSaved={false}
        isSignedIn={false}
      />,
    );
    expect(unsavedHtml).toContain("Save");
    expect(unsavedHtml).not.toContain('aria-pressed="true"');
  });

  it("WatchPlaybackShell renders Save in extraPills + Like/Dislike pills without any public dislike count", () => {
    const video: WatchVideoData = {
      id: "11111111-1111-4111-8111-111111111111",
      profile_id: "owner-1",
      channel_id: "ch-1",
      storage_key: "videos/owner-1/v.mp4",
      playback_url: "https://media.example/v.mp4",
      title: "Public Video",
      status: "ready",
      visibility: "public",
      description: "Desc",
      category: "Tech",
      language: "Kannada",
      tags: [],
      thumbnail_url: null,
      created_at: "2026-12-20T00:00:00.000Z",
      view_count: 100,
      like_count: 12,
      channels: {
        channel_name: "Veyro Creator",
        handle: "veyrocreator",
        avatar_url: null,
      },
      viewerReaction: -1,
      likedByViewer: false,
      savedByViewer: true,
      initialResumeSeconds: 30,
      watchHistoryPaused: false,
      channelSubscriberCount: 50,
      subscribedByViewer: false,
      isOwnChannel: false,
    };

    const html = renderToStaticMarkup(
      <WatchPlaybackShell
        video={video}
        isPlaybackReady
        isSignedIn
        channelName="Veyro Creator"
        channelAvatarUrl={null}
        channelHandle="veyrocreator"
        channelHref="/channel/veyrocreator"
        uploadDate="20 Dec 2026"
        initialComments={{
          status: "ok",
          comments: [],
          totalCount: 0,
          page: 1,
          pageSize: 20,
          hasMore: false,
          commentsEnabled: true,
          isVideoOwner: false,
        }}
      />,
    );

    expect("dislike_count" in video).toBe(false);
    expect("dislikeCount" in video).toBe(false);
    expect(html).toContain("Saved");
    expect(html).toContain('aria-label="Remove dislike"');
    expect(html).toContain("12");
    expect(html).toContain("sticky top-0");
    expect(html).toContain("Be the first to comment");
    expect(html.toLowerCase()).not.toContain("dislikes");
  });
});
