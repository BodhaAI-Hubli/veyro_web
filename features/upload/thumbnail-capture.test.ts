import { describe, expect, it } from "vitest";
import {
  THUMBNAIL_MAX_BYTES,
  computeThumbnailDimensions,
  getCaptureTimestampSeconds,
  validateThumbnailFile,
} from "./thumbnail-capture";

describe("features/upload/thumbnail-capture", () => {
  it("validates thumbnail file MIME type and 2 MB cap", () => {
    expect(
      validateThumbnailFile({ type: "image/jpeg", size: 500_000 }),
    ).toBeNull();
    expect(
      validateThumbnailFile({ type: "image/png", size: 500_000 }),
    ).toBeNull();
    expect(
      validateThumbnailFile({ type: "image/webp", size: THUMBNAIL_MAX_BYTES }),
    ).toBeNull();

    expect(
      validateThumbnailFile({ type: "image/gif", size: 1000 }),
    ).toContain("JPG, PNG, or WebP");
    expect(
      validateThumbnailFile({
        type: "image/jpeg",
        size: THUMBNAIL_MAX_BYTES + 1,
      }),
    ).toContain("2 MB");
    expect(validateThumbnailFile({ type: "image/jpeg", size: 0 })).toContain(
      "empty",
    );
  });

  it("picks ~1s timestamp or scales safely for short videos", () => {
    expect(getCaptureTimestampSeconds(30)).toBe(1);
    expect(getCaptureTimestampSeconds(1.2)).toBe(1);
    expect(getCaptureTimestampSeconds(0.8)).toBe(0.4);
    expect(getCaptureTimestampSeconds(0.05)).toBe(0.1);
    expect(getCaptureTimestampSeconds(Number.NaN)).toBe(0);
    expect(getCaptureTimestampSeconds(0)).toBe(0);
  });

  it("computes bounded 16:9 / aspect-preserving thumbnail dimensions", () => {
    expect(computeThumbnailDimensions(1920, 1080)).toEqual({
      width: 1280,
      height: 720,
    });
    expect(computeThumbnailDimensions(640, 360)).toEqual({
      width: 640,
      height: 360,
    });
    expect(computeThumbnailDimensions(720, 1280)).toEqual({
      width: 405,
      height: 720,
    });
    expect(computeThumbnailDimensions(0, 0)).toEqual({
      width: 1280,
      height: 720,
    });
  });
});
