import { describe, expect, it } from "vitest";
import {
  SHORTS_SIGNED_URL_MAX_AGE_MS,
  SHORTS_VIEW_QUALIFIED_MS,
  computeShortViewThresholdMs,
  getShortPreloadMode,
  getVisibleShortIndices,
  isBrowserDataSaverEnabled,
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
});
