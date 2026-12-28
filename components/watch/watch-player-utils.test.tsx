import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@clerk/nextjs", () => ({
  useUser: () => ({
    isLoaded: true,
    user: {
      fullName: "Karthik",
      username: "karthik",
      imageUrl: "https://img.clerk.com/avatar.png",
    },
  }),
}));

import type { ListVideoCommentsResult } from "@/features/comments";
import { orderUpNextVideos, type FeedVideo, type WatchVideoData } from "@/features/videos";
import ExpandableDescription from "./ExpandableDescription";
import VideoPlayer from "./VideoPlayer";
import WatchActionRow from "./WatchActionRow";
import WatchPlaybackShell from "./WatchPlaybackShell";
import {
  buildWatchShareUrl,
  buildWhatsAppShareUrl,
  clampStartTimeSeconds,
  classifyVideoAspectRatio,
  filterRelatedVideos,
  getDefaultAutoplayEnabled,
  getResumeStorageKey,
  getWatchOverflowMenuItems,
  parseTimestampParam,
  pickAutoplayTarget,
  readSavedPlaybackRate,
  readSavedResumePosition,
  readSavedTheaterMode,
  shareOrCopyLink,
  shouldClearResumePosition,
  shouldIgnoreWatchShortcut,
  writeSavedPlaybackRate,
  writeSavedResumePosition,
  writeSavedTheaterMode,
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
    expect(withPosterHtml).toContain('aria-label="Playback settings"');
    expect(withPosterHtml).not.toContain("144p");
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

    // Stored vertical dimensions reserve the taller ambient stage with one CSS blurred backdrop
    const verticalHtml = renderToStaticMarkup(
      <VideoPlayer
        src="https://cdn.example/short.mp4"
        poster="https://cdn.example/short-poster.jpg"
        title="Vertical Short"
        width={720}
        height={1280}
      />,
    );
    expect(verticalHtml).toContain("max-h-[70dvh]");
    expect(verticalHtml).toContain("aspect-square");
    expect(verticalHtml).toContain("blur-2xl");
    expect(verticalHtml).toContain("motion-reduce:blur-none");
    expect(verticalHtml).toContain("https://cdn.example/short-poster.jpg");
    // Only one blurred element on the stage
    expect(verticalHtml.match(/blur-/g)?.length).toBe(2); // blur-2xl + motion-reduce:blur-none on the single element
  });

  it("renders Title card, channel row, and action row with only Like, Share, and the more menu", () => {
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

    expect(html).toContain('lg:grid-cols-[minmax(0,1fr)_400px]');
    expect(html).toContain("@container");
    expect(html).toContain("@[640px]:flex-row");
    expect(html).toContain("line-clamp-2");
    // Structure order: Title <h1> -> Channel row + Action pills -> ExpandableDescription -> Comments
    const titlePos = html.indexOf("<h1");
    const subscribePos = html.indexOf("Subscribe");
    const descPos = html.indexOf('aria-label="Video description and details"');
    const commentsPos = html.indexOf('aria-label="Comments"');
    expect(titlePos).toBeGreaterThan(-1);
    expect(subscribePos).toBeGreaterThan(titlePos);
    expect(descPos).toBeGreaterThan(subscribePos);
    expect(commentsPos).toBeGreaterThan(descPos);

    // Description summary line: views · TimeAgo · language (and region when set)
    expect(html).toContain("1.5K views");
    expect(html).toContain('dateTime="2026-12-10T10:00:00.000Z"');
    expect(html).toContain("Kannada");
    expect(html).toContain("show more");
    // Channel row
    expect(html).toContain("10 subscribers");
    expect(html).toContain("Subscribe");
    // Signed-out comments prompt + Newest sort only (no Top yet)
    expect(html).toContain("Sign in to comment");
    expect(html).toContain("Newest");
    expect(html).not.toContain(">Top<");
    // Autoplay switch in Up next header
    expect(html).toContain('aria-label="Autoplay next video"');
    // Action row renders Like, Dislike (NO count), Save, WhatsApp pill, Share, Theater toggle, More menu
    expect(html).toContain('role="toolbar"');
    expect(html).toContain("overflow-x-auto");
    expect(html).toContain("snap-x");
    expect(html).toContain("[scrollbar-width:none]");
    expect(html).toContain('aria-label="Like video"');
    expect(html).toContain('aria-label="Dislike video"');
    expect(html).toContain('aria-label="Save to Watch later"');
    expect(html).toContain("https://wa.me/?text=");
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('aria-label="Share video"');
    expect(html).toContain('aria-label="More video actions"');
    expect(html).toContain('aria-label="Theater mode"');
    expect(html.toLowerCase()).not.toContain("dislikes");
    expect(html).not.toContain("Playlist");
    expect(html).not.toContain("Download");
    expect(html).not.toContain("Tip");
    expect(html).not.toContain("Audio Mode");

    // Non-owner overflow menu includes Report and Keyboard shortcuts
    expect(getWatchOverflowMenuItems({ isOwnChannel: false })).toEqual([
      { id: "report", label: "Report" },
      { id: "shortcuts", label: "Keyboard shortcuts (?)" },
    ]);

    // Owner hides Subscribe and Report (keeps shortcuts menu item accessible)
    const ownerHtml = renderToStaticMarkup(
      <WatchPlaybackShell
        video={{ ...video, isOwnChannel: true }}
        isPlaybackReady
        isSignedIn
        channelName="Test Channel"
        channelAvatarUrl={null}
        channelHandle="testchannel"
        channelHref="/channel/testchannel"
        uploadDate="10 Dec 2026"
        initialComments={initialComments}
      />,
    );

    expect(ownerHtml).toContain("https://img.clerk.com/avatar.png");
    expect(ownerHtml).not.toContain("Subscribe");
    expect(ownerHtml).not.toContain('aria-label="Report video"');
    expect(getWatchOverflowMenuItems({ isOwnChannel: true })).toEqual([
      { id: "shortcuts", label: "Keyboard shortcuts (?)" },
    ]);

    // WatchActionRow renders Like, Share, and More cleanly
    const actionRowHtml = renderToStaticMarkup(
      <WatchActionRow
        videoId={video.id}
        title={video.title}
        initialLiked
        initialLikeCount={120}
        isSignedIn
        isOwnChannel={false}
        onReportClick={vi.fn()}
      />,
    );
    expect(actionRowHtml).toContain('aria-pressed="true"');
    expect(actionRowHtml).toContain("border-veyro-coral");
    expect(actionRowHtml).toContain('aria-label="Share video"');
    expect(actionRowHtml).toContain('aria-label="More video actions"');

    // ExpandableDescription omits city-wide district label in single-city mode,
    // and shows specific Hubli-Dharwad area when set.
    const withAreaHtml = renderToStaticMarkup(
      <ExpandableDescription
        description="Plain description"
        viewCount={2500}
        uploadDate="10 Dec 2026"
        createdAt="2026-12-10T10:00:00.000Z"
        category="Music"
        language="Kannada"
        region="dharwad"
        area="vidyanagar"
        tags={[]}
      />,
    );
    expect(withAreaHtml).not.toContain("Dharwad, Karnataka");
    expect(withAreaHtml).toContain("Vidyanagar");
    expect(withAreaHtml).toContain("2.5K views");
    expect(withAreaHtml).toContain("Kannada");

    // ExpandableDescription omits district pill when region is unset/invalid
    const withoutRegionHtml = renderToStaticMarkup(
      <ExpandableDescription
        title="No Region"
        channelHandle="testchannel"
        channelHref="/channel/testchannel"
        description="Plain description"
        likeCount={5}
        viewCount={10}
        uploadDate="10 Dec 2026"
        createdAt="2026-12-10T10:00:00.000Z"
        category="Music"
        language="Kannada"
        region={null}
        tags={[]}
      />,
    );
    expect(withoutRegionHtml).not.toContain("/local?region=");
  });

  it("filters Up Next videos by all, channel handle, region, and category cleanly and excludes Shorts/private/unlisted", () => {
    const base = {
      status: "ready" as const,
      visibility: "public" as const,
      description: null,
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
        title: "Same Channel Dharwad Music",
        category: "Music",
        region: "dharwad",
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
        title: "Other Channel Dharwad Tech",
        category: "Tech",
        region: "dharwad",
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
        title: "Same Channel Mysuru Music",
        category: "Music",
        region: "mysuru",
        language: "Hindi",
        profile_id: "p1",
        channel_id: "c1",
        storage_key: "v3",
        playback_url: null,
        channels: { channel_name: "Alpha", handle: "Alpha", avatar_url: null },
      },
      {
        ...base,
        id: "a4",
        title: "Hidden Short",
        is_short: true,
        category: "Music",
        region: "dharwad",
        language: "Kannada",
        profile_id: "p1",
        channel_id: "c1",
        storage_key: "v4",
        playback_url: null,
        channels: { channel_name: "Alpha", handle: "alpha", avatar_url: null },
      },
    ];

    expect(
      filterRelatedVideos(related, "all", {
        channelHandle: "alpha",
        region: "dharwad",
        category: "Music",
      }).map((v) => v.id),
    ).toEqual(["a1", "a2", "a3"]);

    expect(
      filterRelatedVideos(related, "channel", {
        channelHandle: "alpha",
        region: "dharwad",
        category: "Music",
      }).map((v) => v.id),
    ).toEqual(["a1", "a3"]);

    expect(
      filterRelatedVideos(related, "region", {
        channelHandle: "alpha",
        region: "dharwad",
        category: "Music",
      }).map((v) => v.id),
    ).toEqual(["a1", "a2"]);

    expect(
      filterRelatedVideos(related, "category", {
        channelHandle: "alpha",
        region: "dharwad",
        category: "Music",
      }).map((v) => v.id),
    ).toEqual(["a1", "a3"]);
  });
});

describe("Watch player upgrade utilities", () => {
  it("ignores keyboard shortcuts inside inputs, textareas, selects, and contenteditable elements", () => {
    expect(shouldIgnoreWatchShortcut(null)).toBe(false);
    expect(shouldIgnoreWatchShortcut({ tagName: "BUTTON" } as unknown as EventTarget)).toBe(false);
    expect(shouldIgnoreWatchShortcut({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(shouldIgnoreWatchShortcut({ tagName: "textarea" } as unknown as EventTarget)).toBe(true);
    expect(shouldIgnoreWatchShortcut({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true);
    expect(
      shouldIgnoreWatchShortcut({
        tagName: "DIV",
        isContentEditable: true,
      } as unknown as EventTarget),
    ).toBe(true);
    expect(
      shouldIgnoreWatchShortcut({
        tagName: "SPAN",
        closest: (selector: string) =>
          selector.includes("contenteditable") ? {} : null,
      } as unknown as EventTarget),
    ).toBe(true);
  });

  it("persists speed and theater mode and survives localStorage failures", () => {
    const map = new Map<string, string>();
    const workingStorage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };

    expect(writeSavedPlaybackRate(1.5, workingStorage)).toBe(true);
    expect(readSavedPlaybackRate(workingStorage)).toBe(1.5);
    expect(writeSavedPlaybackRate(3, workingStorage)).toBe(false);
    expect(readSavedPlaybackRate(workingStorage)).toBe(1.5);

    expect(writeSavedTheaterMode(true, workingStorage)).toBe(true);
    expect(readSavedTheaterMode(workingStorage)).toBe(true);

    const brokenStorage = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };

    expect(readSavedPlaybackRate(brokenStorage)).toBe(1);
    expect(writeSavedPlaybackRate(1.25, brokenStorage)).toBe(false);
    expect(readSavedTheaterMode(brokenStorage)).toBe(false);
    expect(writeSavedTheaterMode(true, brokenStorage)).toBe(false);
  });

  it("parses and clamps ?t= URL timestamps cleanly", () => {
    expect(parseTimestampParam("0")).toBe(0);
    expect(parseTimestampParam("83")).toBe(83);
    expect(parseTimestampParam(["120"])).toBe(120);
    expect(parseTimestampParam("-5")).toBeNull();
    expect(parseTimestampParam("12.5")).toBeNull();
    expect(parseTimestampParam("1m30s")).toBeNull();
    expect(parseTimestampParam("")).toBeNull();

    expect(clampStartTimeSeconds(83, 120)).toBe(83);
    expect(clampStartTimeSeconds(200, 120)).toBe(119);
    expect(clampStartTimeSeconds(10, null)).toBe(10);
    expect(clampStartTimeSeconds(-1, 120)).toBeNull();
  });

  it("saves resume position and clears it at 95% watched", () => {
    const map = new Map<string, string>();
    const storage = {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
    };

    expect(shouldClearResumePosition(94, 100)).toBe(false);
    expect(shouldClearResumePosition(95, 100)).toBe(true);

    expect(writeSavedResumePosition("vid-1", 3, 100, storage)).toBe("ignored");
    expect(writeSavedResumePosition("vid-1", 42, 100, storage)).toBe("saved");
    expect(readSavedResumePosition("vid-1", storage)).toBe(42);
    expect(map.has(getResumeStorageKey("vid-1"))).toBe(true);

    expect(writeSavedResumePosition("vid-1", 95, 100, storage)).toBe("cleared");
    expect(readSavedResumePosition("vid-1", storage)).toBeNull();
    expect(map.has(getResumeStorageKey("vid-1"))).toBe(false);
  });

  it("respects Data Saver for autoplay default and never targets Shorts or private items", () => {
    expect(getDefaultAutoplayEnabled({ saveData: true })).toBe(false);
    expect(getDefaultAutoplayEnabled({ saveData: false })).toBe(true);

    const candidates: FeedVideo[] = [
      {
        id: "short-1",
        title: "Vertical Short",
        status: "ready",
        visibility: "public",
        is_short: true,
        description: null,
        category: "Music",
        language: "Kannada",
        tags: null,
        thumbnail_url: null,
        created_at: "2026-12-20T10:00:00.000Z",
        view_count: 10,
        like_count: 1,
        channels: null,
      },
      {
        id: "priv-1",
        title: "Private Video",
        status: "ready",
        visibility: "private",
        is_short: false,
        description: null,
        category: "Music",
        language: "Kannada",
        tags: null,
        thumbnail_url: null,
        created_at: "2026-12-20T09:00:00.000Z",
        view_count: 10,
        like_count: 1,
        channels: null,
      },
      {
        id: "pub-1",
        title: "Public Regular",
        status: "ready",
        visibility: "public",
        is_short: false,
        description: null,
        category: "Music",
        language: "Kannada",
        tags: null,
        thumbnail_url: null,
        created_at: "2026-12-20T08:00:00.000Z",
        view_count: 10,
        like_count: 1,
        channels: null,
      },
    ];

    expect(pickAutoplayTarget(candidates)?.id).toBe("pub-1");
    expect(pickAutoplayTarget(candidates.slice(0, 2))).toBeNull();
  });

  it("builds Share and WhatsApp URLs with optional ?t= timestamp", () => {
    const plain = buildWatchShareUrl("https://veyro.in", "vid-99");
    expect(plain).toBe("https://veyro.in/watch/vid-99");

    const withTime = buildWatchShareUrl("https://veyro.in/", "vid-99", {
      startAtSeconds: 83.7,
    });
    expect(withTime).toBe("https://veyro.in/watch/vid-99?t=83");

    const wa = buildWhatsAppShareUrl("Karnataka Travel", withTime);
    expect(wa).toBe(
      `https://wa.me/?text=${encodeURIComponent("Karnataka Travel https://veyro.in/watch/vid-99?t=83")}`,
    );
  });

  it("orders Up next by same channel, same region, same category, then newest (max 20, no Shorts/private/unlisted)", () => {
    const makeCandidate = (
      id: string,
      overrides: Partial<FeedVideo> = {},
    ): FeedVideo => ({
      id,
      title: id,
      status: "ready",
      visibility: "public",
      is_short: false,
      description: null,
      category: "Other",
      language: "Kannada",
      region: "mysuru",
      tags: null,
      thumbnail_url: null,
      created_at: "2026-12-10T10:00:00.000Z",
      view_count: 10,
      like_count: 1,
      channels: { channel_name: "Other", handle: "other", avatar_url: null },
      ...overrides,
    });

    const current = {
      id: "cur",
      category: "Tech",
      region: "dharwad",
      channels: { channel_name: "Me", handle: "me", avatar_url: null },
    };

    const items: FeedVideo[] = [
      makeCandidate("cur"),
      makeCandidate("short-skip", { is_short: true }),
      makeCandidate("priv-skip", { visibility: "private" }),
      makeCandidate("unlisted-skip", { visibility: "unlisted" }),
      makeCandidate("newest-fallback", { created_at: "2026-12-20T10:00:00.000Z" }),
      makeCandidate("same-category", { category: "tech", created_at: "2026-12-11T10:00:00.000Z" }),
      makeCandidate("same-region", { region: "dharwad", created_at: "2026-12-11T10:00:00.000Z" }),
      makeCandidate("same-channel", {
        channels: { channel_name: "Me", handle: "ME", avatar_url: null },
        created_at: "2026-12-09T10:00:00.000Z",
      }),
    ];

    expect(orderUpNextVideos(items, current, 20).map((v) => v.id)).toEqual([
      "same-channel",
      "same-region",
      "same-category",
      "newest-fallback",
    ]);

    const many = Array.from({ length: 25 }, (_, i) =>
      makeCandidate(`v-${i}`, {
        created_at: `2026-12-${String((i % 20) + 1).padStart(2, "0")}T10:00:00.000Z`,
      }),
    );
    expect(orderUpNextVideos(many, current, 30)).toHaveLength(20);
  });
});
