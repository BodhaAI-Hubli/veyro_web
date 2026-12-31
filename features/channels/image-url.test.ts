import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  detectImageMimeFromMagicBytes,
  resetChannelImageWarningForTests,
  resolveChannelAvatar,
  resolveChannelImageUrl,
  resolveChannelImages,
} from "./image-url";

describe("features/channels/image-url", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    resetChannelImageWarningForTests();
  });

  it("detects valid JPEG, PNG, and WebP magic bytes and rejects spoofed files", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0,
    ]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x10, 0x20, 0x30, 0x40, 0x57, 0x45, 0x42, 0x50,
    ]);
    const html = new Uint8Array(
      Array.from("<script>alert(1)</script>").map((c) => c.charCodeAt(0)),
    );
    const exe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]);
    const tooShort = new Uint8Array([0xff, 0xd8]);

    expect(detectImageMimeFromMagicBytes(jpeg)).toBe("image/jpeg");
    expect(detectImageMimeFromMagicBytes(png)).toBe("image/png");
    expect(detectImageMimeFromMagicBytes(webp)).toBe("image/webp");
    expect(detectImageMimeFromMagicBytes(html)).toBeNull();
    expect(detectImageMimeFromMagicBytes(exe)).toBeNull();
    expect(detectImageMimeFromMagicBytes(tooShort)).toBeNull();
  });

  it("builds URLs solely from NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL and falls back to legacy url when key is null", () => {
    vi.stubEnv("NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL", "https://avatars.veyro.in/");
    vi.stubEnv("NEXT_PUBLIC_MEDIA_BASE_URL", "https://private-media.veyro.in");

    expect(
      resolveChannelImageUrl(
        "channel-images/p1/avatar/a1.webp",
        "https://legacy.example/avatar.jpg",
      ),
    ).toBe("https://avatars.veyro.in/channel-images/p1/avatar/a1.webp");

    expect(
      resolveChannelImageUrl(
        null,
        "https://ogespplxqsicwgolypxi.supabase.co/storage/v1/object/public/channel-assets/a.jpg",
      ),
    ).toBe(
      "https://ogespplxqsicwgolypxi.supabase.co/storage/v1/object/public/channel-assets/a.jpg",
    );

    expect(resolveChannelImageUrl(null, null)).toBeNull();
    expect(resolveChannelImageUrl("videos/p1/raw.mp4", null)).toBeNull();
    expect(resolveChannelImageUrl("channel-images/../evil.webp", null)).toBeNull();
  });

  it("returns null (initials/gradient) and warns once when NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL is missing", () => {
    vi.stubEnv("NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL", "");
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(
      resolveChannelImageUrl("channel-images/p1/avatar/a1.webp", "https://legacy.example/a.jpg"),
    ).toBeNull();
    expect(
      resolveChannelImageUrl("channel-images/p1/banner/b1.png", null),
    ).toBeNull();
    expect(warnSpy).toHaveBeenCalledTimes(1);

    warnSpy.mockRestore();
  });

  it("resolves avatar and banner helpers synchronously", () => {
    vi.stubEnv("NEXT_PUBLIC_CHANNEL_IMAGE_BASE_URL", "https://avatars.veyro.in");

    expect(
      resolveChannelImages({
        avatar_storage_key: "channel-images/p1/avatar/a1.webp",
        banner_storage_key: "channel-images/p1/banner/b1.png",
        avatar_url: null,
        banner_url: null,
      }),
    ).toEqual({
      avatar_storage_key: "channel-images/p1/avatar/a1.webp",
      banner_storage_key: "channel-images/p1/banner/b1.png",
      avatar_url: "https://avatars.veyro.in/channel-images/p1/avatar/a1.webp",
      banner_url: "https://avatars.veyro.in/channel-images/p1/banner/b1.png",
    });

    expect(
      resolveChannelAvatar({
        avatar_storage_key: "channel-images/p1/avatar/a1.webp",
        avatar_url: null,
      }).avatar_url,
    ).toBe("https://avatars.veyro.in/channel-images/p1/avatar/a1.webp");
  });
});
