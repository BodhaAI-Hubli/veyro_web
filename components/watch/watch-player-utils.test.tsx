import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

import type { ListVideoCommentsResult } from "@/features/comments";
import type { WatchVideoData } from "@/features/videos";
import VideoPlayer from "./VideoPlayer";
import WatchPlaybackShell from "./WatchPlaybackShell";
import {
  classifyVideoAspectRatio,
  filterRelatedVideos,
  shareOrCopyLink,
} from "./watch-player-utils";

describe("classifyVideoAspectRatio", () => {
  it("classifies 16:9 and invalid dimensions as landscape", () => {
    expect(classifyVideoAspectRatio(1920, 1080)).toBe("landscape");
    expect(classifyVideoAspectRatio(1280, 720)).toBe("landscape");
    expect(classifyVideoAspectRatio(0, 0)).toBe("landscape");
    expect(classifyVideoAspectRatio(null, undefined)).toBe("landscape");
    expect(classifyVideoAspectRatio(-100, 200)).toBe("landscape");
  });

  it("classifies vertical (9:16, 4:5) dimensions as vertical", () => {
    expect(classifyVideoAspectRatio(1080, 1920)).toBe("vertical");
    expect(classifyVideoAspectRatio(720, 1280)).toBe("vertical");
    expect(classifyVideoAspectRatio(1080, 1350)).toBe("vertical");
  });

  it("classifies 1:1 and near-square dimensions as square", () => {
    expect(classifyVideoAspectRatio(1080, 1080)).toBe("square");
    expect(classifyVideoAspectRatio(720, 720)).toBe("square");
    expect(classifyVideoAspectRatio(1000, 1050)).toBe("square");
  });
});

describe("shareOrCopyLink", () => {
  it("uses Web Share API when available and stops without copying", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();

    const result = await shareOrCopyLink(
      { title: "Demo Video", url: "https://veyro.in/watch/123" },
      { share, writeText },
    );

    expect(result).toEqual({ status: "shared" });
    expect(share).toHaveBeenCalledWith({
      title: "Demo Video",
      url: "https://veyro.in/watch/123",
    });
    expect(writeText).not.toHaveBeenCalled();
  });

  it("returns aborted without copying when user cancels Web Share sheet", async () => {
    const abortError = new Error("Share canceled");
    abortError.name = "AbortError";
    const share = vi.fn().mockRejectedValue(abortError);
    const writeText = vi.fn();

    const result = await shareOrCopyLink(
      { title: "Demo Video", url: "https://veyro.in/watch/123" },
      { share, writeText },
    );

    expect(result).toEqual({ status: "aborted" });
    expect(writeText).not.toHaveBeenCalled();
  });

  it("falls back to navigator.clipboard.writeText when Web Share is unavailable or fails", async () => {
    const share = vi.fn().mockRejectedValue(new Error("Not supported"));
    const writeText = vi.fn().mockResolvedValue(undefined);

    const afterShareError = await shareOrCopyLink(
      { title: "Demo", url: "https://veyro.in/watch/123" },
      { share, writeText },
    );
    expect(afterShareError).toEqual({ status: "copied" });
    expect(writeText).toHaveBeenCalledWith("https://veyro.in/watch/123");

    const withoutShare = await shareOrCopyLink(
      { title: "Demo", url: "https://veyro.in/watch/456" },
      { share: undefined, writeText },
    );
    expect(withoutShare).toEqual({ status: "copied" });
    expect(writeText).toHaveBeenCalledWith("https://veyro.in/watch/456");
  });

  it("falls back to execCopy if clipboard writeText rejects, and returns failed when all fail", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("Denied"));
    const execCopy = vi.fn().mockReturnValue(true);

    const copiedViaExec = await shareOrCopyLink(
      { title: "Demo", url: "https://veyro.in/watch/789" },
      { share: undefined, writeText, execCopy },
    );
    expect(copiedViaExec).toEqual({ status: "copied" });
    expect(execCopy).toHaveBeenCalledWith("https://veyro.in/watch/789");

    const failed = await shareOrCopyLink(
      { title: "Demo", url: "https://veyro.in/watch/789" },
      { share: undefined, writeText, execCopy: () => false },
    );
    expect(failed).toEqual({ status: "failed" });
  });
});

describe("Watch player & action bar SSR markup", () => {
  it("renders preload=metadata, poster, and play button, and fallback gradient without thumbnail", () => {
    const withPosterHtml = renderToStaticMarkup(
      <VideoPlayer
        src="https://cdn.example/video.mp4"
        poster="https://cdn.example/poster.jpg"
        title="Poster Video"
      />,
    );

    expect(withPosterHtml).toContain('data-vjs-player="true"');
    expect(withPosterHtml).toContain('preload="metadata"');
    expect(withPosterHtml).toContain('poster="https://cdn.example/poster.jpg"');
    expect(withPosterHtml).toContain('aria-label="Play Poster Video"');
    expect(withPosterHtml).not.toContain("blur-");

    const noPosterHtml = renderToStaticMarkup(
      <VideoPlayer
        src="https://cdn.example/video.mp4"
        poster={null}
        title="Fallback Video"
        category="Music"
      />,
    );

    expect(noPosterHtml).toContain("from-veyro-surface");
    expect(noPosterHtml).toContain("Music");
    expect(noPosterHtml).toContain('aria-label="Play Fallback Video"');
  });

  it("renders Like, Share, and Report in one horizontally scrollable toolbar without Tip or Audio Mode", () => {
    const video: WatchVideoData = {
      id: "11111111-1111-4111-8111-111111111111",
      profile_id: "owner-1",
      channel_id: "channel-1",
      title: "Sample Kannada Video",
      description: "Test description",
      category: "Music",
      language: "Kannada",
      tags: ["music"],
      visibility: "public",
      status: "ready",
      storage_key: "videos/owner-1/video.mp4",
      commentsEnabled: true,
      view_count: 1500,
      like_count: 120,
      commentCount: 0,
      created_at: "2026-12-10T10:00:00.000Z",
      thumbnail_url: null,
      playback_url: "https://cdn.example/video.mp4",
      isOwnChannel: false,
      likedByViewer: false,
      subscribedByViewer: false,
      channelSubscriberCount: 10,
      channels: {
        channel_name: "Test Channel",
        handle: "testchannel",
        avatar_url: null,
      },
    };

    const initialComments: ListVideoCommentsResult = {
      status: "ok",
      comments: [],
      totalCount: 0,
      page: 1,
      pageSize: 20,
      hasMore: false,
      commentsEnabled: true,
      isVideoOwner: false,
    };

    const html = renderToStaticMarkup(
      <WatchPlaybackShell
        video={video}
        isPlaybackReady
        isSignedIn={false}
        channelName="Test Channel"
        channelAvatarUrl={null}
        channelHandle="testchannel"
        channelHref="/channel/testchannel"
        uploadDate="10 Dec 2026"
        initialComments={initialComments}
      />,
    );

    expect(html).toContain('lg:grid-cols-[minmax(0,1fr)_336px]');
    expect(html).toContain('role="toolbar"');
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain('aria-label="Like video"');
    expect(html).toContain('aria-label="Share video"');
    expect(html).toContain('aria-label="Report video"');
    expect(html).toContain('aria-label="Theater mode"');
    expect(html).toContain("10 subscribers");
    expect(html).not.toContain("Tip");
    expect(html).not.toContain("Audio Mode");
  });

  it("filters Up Next videos by all, channel handle, and language cleanly", () => {
    const base = {
      status: "ready" as const,
      visibility: "public" as const,
      description: null,
      category: "Music",
      tags: null,
      thumbnail_url: null,
      created_at: "2026-12-10T10:00:00.000Z",
      view_count: 100,
      like_count: 10,
    };

    const related: WatchVideoData[] = [
      {
        ...base,
        id: "a1",
        title: "Same Channel Kannada",
        language: "Kannada",
        profile_id: "p1",
        channel_id: "c1",
        storage_key: "v1",
        playback_url: null,
        channels: { channel_name: "Alpha", handle: "alpha", avatar_url: null },
      },
      {
        ...base,
        id: "a2",
        title: "Other Channel Kannada",
        language: "Kannada",
        profile_id: "p2",
        channel_id: "c2",
        storage_key: "v2",
        playback_url: null,
        channels: { channel_name: "Beta", handle: "beta", avatar_url: null },
      },
      {
        ...base,
        id: "a3",
        title: "Same Channel Hindi",
        language: "Hindi",
        profile_id: "p1",
        channel_id: "c1",
        storage_key: "v3",
        playback_url: null,
        channels: { channel_name: "Alpha", handle: "Alpha", avatar_url: null },
      },
    ];

    expect(
      filterRelatedVideos(related, "all", {
        channelHandle: "alpha",
        language: "Kannada",
      }).map((v) => v.id),
    ).toEqual(["a1", "a2", "a3"]);

    expect(
      filterRelatedVideos(related, "channel", {
        channelHandle: "alpha",
        language: "Kannada",
      }).map((v) => v.id),
    ).toEqual(["a1", "a3"]);

    expect(
      filterRelatedVideos(related, "language", {
        channelHandle: "alpha",
        language: "kannada",
      }).map((v) => v.id),
    ).toEqual(["a1", "a2"]);
  });
});
