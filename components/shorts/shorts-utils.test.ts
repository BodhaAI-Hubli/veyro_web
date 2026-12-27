import { describe, expect, it } from "vitest";
import {
  SHORTS_SIGNED_URL_MAX_AGE_MS,
  SHORTS_VIEW_QUALIFIED_MS,
  buildShortPath,
  computeSeekSeconds,
  computeShortViewThresholdMs,
  getShortPreloadMode,
  getShortsKeyboardAction,
  getVisibleShortIndices,
  isBrowserDataSaverEnabled,
  mergeUniqueShorts,
  shouldAutoplayShort,
  shouldRefreshShortUrl,
} from "./shorts-utils";

describe("components/shorts/shorts-utils", () => {
  it("keeps at most 3 items (prev, current, next) in the DOM window", () => {
    expect(getVisibleShortIndices(0, 0)).toEqual([]);
    expect(getVisibleShortIndices(0, 10)).toEqual([0, 1]);
    expect(getVisibleShortIndices(3, 10)).toEqual([2, 3, 4]);
    expect(getVisibleShortIndices(9, 10)).toEqual([8, 9]);
  });

  it("enforces Data Saver (no autoplay, preload='none' everywhere) and normal preload rules", () => {
    expect(getShortPreloadMode({ role: "current", dataSaver: false })).toBe(
      "auto",
    );
    expect(getShortPreloadMode({ role: "next", dataSaver: false })).toBe(
      "metadata",
    );
    expect(getShortPreloadMode({ role: "prev", dataSaver: false })).toBe("none");

    expect(getShortPreloadMode({ role: "current", dataSaver: true })).toBe(
      "none",
    );
    expect(getShortPreloadMode({ role: "next", dataSaver: true })).toBe("none");
    expect(getShortPreloadMode({ role: "prev", dataSaver: true })).toBe("none");

    expect(
      shouldAutoplayShort({ isActive: true, dataSaver: false, tabHidden: false }),
    ).toBe(true);
    expect(
      shouldAutoplayShort({ isActive: true, dataSaver: true, tabHidden: false }),
    ).toBe(false);
    expect(
      shouldAutoplayShort({ isActive: true, dataSaver: false, tabHidden: true }),
    ).toBe(false);
    expect(isBrowserDataSaverEnabled({ connection: { saveData: true } })).toBe(
      true,
    );
    expect(isBrowserDataSaverEnabled({ connection: { saveData: false } })).toBe(
      false,
    );
  });

  it("computes the 3-second Short view threshold and 80% rule for clips under 3.5s", () => {
    expect(computeShortViewThresholdMs(30)).toBe(SHORTS_VIEW_QUALIFIED_MS);
    expect(computeShortViewThresholdMs(null)).toBe(SHORTS_VIEW_QUALIFIED_MS);
    expect(computeShortViewThresholdMs(2)).toBe(1600);
    expect(computeShortViewThresholdMs(0.5)).toBe(800);
  });

  it("triggers signed URL refresh after 45 minutes", () => {
    const issued = 1_700_000_000_000;
    expect(shouldRefreshShortUrl(issued, issued + 44 * 60_000)).toBe(false);
    expect(
      shouldRefreshShortUrl(issued, issued + SHORTS_SIGNED_URL_MAX_AGE_MS),
    ).toBe(true);
    expect(shouldRefreshShortUrl(null, issued)).toBe(false);
  });

  it("deduplicates incoming Shorts by seen ID and builds shareable /shorts/<id> URLs", () => {
    const makeShort = (id: string) =>
      ({
        id,
        title: `Short ${id}`,
        status: "ready",
        visibility: "public",
        description: null,
        category: null,
        language: null,
        tags: null,
        thumbnail_url: null,
        created_at: "2026-12-20T00:00:00.000Z",
        view_count: 0,
        like_count: 0,
        channels: null,
        profile_id: "p1",
        channel_id: "c1",
        storage_key: `videos/p1/${id}`,
        playback_url: "https://b2.example/video.mp4",
        is_short: true,
        duration_seconds: 15,
        width: 720,
        height: 1280,
      }) as Parameters<typeof mergeUniqueShorts>[0][number];

    const seen = new Set<string>(["id-1"]);
    const merged = mergeUniqueShorts(
      [makeShort("id-1"), makeShort("id-2")],
      [makeShort("id-2"), makeShort("id-3")],
      seen,
    );

    expect(merged.map((s) => s.id)).toEqual(["id-1", "id-2", "id-3"]);
    expect(buildShortPath("11111111-1111-4111-8111-111111111111")).toBe(
      "/shorts/11111111-1111-4111-8111-111111111111",
    );
  });

  it("maps Arrow/J/K keyboard shortcuts while ignoring inputs and disabled overlays", () => {
    expect(getShortsKeyboardAction({ key: "ArrowDown" })).toBe("next");
    expect(getShortsKeyboardAction({ key: "j" })).toBe("next");
    expect(getShortsKeyboardAction({ key: "J" })).toBe("next");
    expect(getShortsKeyboardAction({ key: "ArrowUp" })).toBe("prev");
    expect(getShortsKeyboardAction({ key: "k" })).toBe("prev");
    expect(getShortsKeyboardAction({ key: "K" })).toBe("prev");

    expect(
      getShortsKeyboardAction({
        key: "j",
        target: { tagName: "INPUT" },
      }),
    ).toBeNull();
    expect(
      getShortsKeyboardAction({
        key: "ArrowDown",
        target: { tagName: "TEXTAREA" },
      }),
    ).toBeNull();
    expect(
      getShortsKeyboardAction({
        key: "k",
        target: { tagName: "DIV", isContentEditable: true },
      }),
    ).toBeNull();
    expect(
      getShortsKeyboardAction({ key: "j" }, { disabled: true }),
    ).toBeNull();

    expect(computeSeekSeconds(0.5, 20)).toBe(10);
    expect(computeSeekSeconds(2, 20)).toBe(20);
    expect(computeSeekSeconds(-1, 20)).toBe(0);
  });
});
