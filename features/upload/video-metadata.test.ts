import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SHORT_MAX_SIZE_BYTES,
  normalizeOptionalIntInRange,
  normalizeProbedVideoMetadata,
  probeVideoFileMetadata,
  resolveServerShortClassification,
  validateShortEligibility,
} from "./video-metadata";

describe("features/upload/video-metadata", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("validates Shorts eligibility (<= 50MB, 1..60s, vertical or square H.264 MP4)", () => {
    expect(
      validateShortEligibility({
        fileSizeBytes: 12 * 1024 * 1024,
        mimeType: "video/mp4",
        durationSeconds: 45,
        width: 720,
        height: 1280,
      }),
    ).toEqual({ ok: true });

    expect(
      validateShortEligibility({
        fileSizeBytes: SHORT_MAX_SIZE_BYTES,
        mimeType: "video/mp4",
        durationSeconds: 60,
        width: 1080,
        height: 1080,
      }),
    ).toEqual({ ok: true });

    expect(
      validateShortEligibility({
        fileSizeBytes: SHORT_MAX_SIZE_BYTES + 1,
        mimeType: "video/mp4",
        durationSeconds: 30,
        width: 720,
        height: 1280,
      }).ok,
    ).toBe(false);

    expect(
      validateShortEligibility({
        fileSizeBytes: 10 * 1024 * 1024,
        mimeType: "video/mp4",
        durationSeconds: 61,
        width: 720,
        height: 1280,
      }).ok,
    ).toBe(false);

    expect(
      validateShortEligibility({
        fileSizeBytes: 10 * 1024 * 1024,
        mimeType: "video/mp4",
        durationSeconds: null,
        width: 720,
        height: 1280,
      }).ok,
    ).toBe(false);

    expect(
      validateShortEligibility({
        fileSizeBytes: 10 * 1024 * 1024,
        mimeType: "video/mp4",
        durationSeconds: 20,
        width: 1280,
        height: 720,
      }).ok,
    ).toBe(false);

    expect(
      validateShortEligibility({
        fileSizeBytes: 10 * 1024 * 1024,
        mimeType: "video/quicktime",
        durationSeconds: 20,
        width: 720,
        height: 1280,
      }).ok,
    ).toBe(false);
  });

  it("normalizes probed metadata safely", () => {
    expect(normalizeProbedVideoMetadata(29.6, 720, 1280)).toEqual({
      durationSeconds: 30,
      width: 720,
      height: 1280,
    });
    expect(normalizeProbedVideoMetadata(0.2, 720, 1280)).toEqual({
      durationSeconds: 1,
      width: 720,
      height: 1280,
    });
    expect(normalizeProbedVideoMetadata(Number.NaN, 0, 99999)).toEqual({
      durationSeconds: null,
      width: null,
      height: null,
    });
  });

  it("computes server Short classification from showInShorts boolean and validated bounds", () => {
    expect(normalizeOptionalIntInRange(45, 1, 86_400)).toBe(45);
    expect(normalizeOptionalIntInRange(90_000, 1, 86_400)).toBeNull();
    expect(normalizeOptionalIntInRange("45", 1, 86_400)).toBeNull();

    // Missing or non-boolean showInShorts defaults to false (isShort: false)
    expect(
      resolveServerShortClassification({
        rawShowInShorts: undefined,
        fileSizeBytes: 12 * 1024 * 1024,
        mimeType: "video/mp4",
        durationSeconds: 30,
        width: 720,
        height: 1280,
      }),
    ).toEqual({ ok: true, isShort: false });

    expect(
      resolveServerShortClassification({
        rawShowInShorts: "true",
        fileSizeBytes: 12 * 1024 * 1024,
        mimeType: "video/mp4",
        durationSeconds: 30,
        width: 720,
        height: 1280,
      }),
    ).toEqual({ ok: true, isShort: false });

    // Valid opt-in produces isShort: true
    expect(
      resolveServerShortClassification({
        rawShowInShorts: true,
        fileSizeBytes: 12 * 1024 * 1024,
        mimeType: "video/mp4",
        durationSeconds: 30,
        width: 720,
        height: 1280,
      }),
    ).toEqual({ ok: true, isShort: true });

    // showInShorts: true on ineligible file rejects cleanly
    expect(
      resolveServerShortClassification({
        rawShowInShorts: true,
        fileSizeBytes: 12 * 1024 * 1024,
        mimeType: "video/mp4",
        durationSeconds: 30,
        width: 1280,
        height: 720,
      }).ok,
    ).toBe(false);
  });

  it("reads video metadata via hidden video element and revokes object URL", async () => {
    const createObjectURL = vi.fn(() => "blob:short-preview");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.stubGlobal("window", globalThis);

    const fakeVideo: {
      muted: boolean;
      playsInline: boolean;
      preload: string;
      src: string;
      duration: number;
      videoWidth: number;
      videoHeight: number;
      onloadedmetadata: (() => void) | null;
      onerror: (() => void) | null;
    } = {
      muted: false,
      playsInline: false,
      preload: "",
      src: "",
      duration: 42.3,
      videoWidth: 720,
      videoHeight: 1280,
      onloadedmetadata: null,
      onerror: null,
    };

    vi.stubGlobal("document", {
      createElement: vi.fn(() => fakeVideo),
    });

    const file = new File(["mp4"], "clip.mp4", { type: "video/mp4" });
    const promise = probeVideoFileMetadata(file, 8_000);
    fakeVideo.onloadedmetadata?.();

    await expect(promise).resolves.toEqual({
      durationSeconds: 42,
      width: 720,
      height: 1280,
    });
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:short-preview");
  });

  it("falls back to nulls on metadata probe timeout or error and revokes object URL", async () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => "blob:timeout-preview");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.stubGlobal("window", globalThis);

    const fakeVideo = {
      muted: false,
      playsInline: false,
      preload: "",
      src: "",
      duration: 0,
      videoWidth: 0,
      videoHeight: 0,
      onloadedmetadata: null as (() => void) | null,
      onerror: null as (() => void) | null,
    };

    vi.stubGlobal("document", {
      createElement: vi.fn(() => fakeVideo),
    });

    const file = new File(["mp4"], "broken.mp4", { type: "video/mp4" });
    const timeoutPromise = probeVideoFileMetadata(file, 8_000);
    await vi.advanceTimersByTimeAsync(8_001);

    await expect(timeoutPromise).resolves.toEqual({
      durationSeconds: null,
      width: null,
      height: null,
    });
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:timeout-preview");

    const errorPromise = probeVideoFileMetadata(file, 8_000);
    fakeVideo.onerror?.();
    await expect(errorPromise).resolves.toEqual({
      durationSeconds: null,
      width: null,
      height: null,
    });
  });
});
