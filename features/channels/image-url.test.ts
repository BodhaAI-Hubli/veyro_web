import { describe, expect, it, vi } from "vitest";
import {
  detectImageMimeFromMagicBytes,
  resolveChannelImageUrl,
} from "./image-url";

describe("features/channels/image-url", () => {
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

  it("prefers server-owned storage key over legacy url and falls back to legacy url when key is null", async () => {
    vi.stubEnv("NEXT_PUBLIC_MEDIA_BASE_URL", "https://media.veyro.in/");

    const resolvedFromKey = await resolveChannelImageUrl(
      "channel-images/p1/avatar/a1.webp",
      "https://legacy.example/avatar.jpg",
    );
    expect(resolvedFromKey).toBe(
      "https://media.veyro.in/channel-images/p1/avatar/a1.webp",
    );

    const legacyFallback = await resolveChannelImageUrl(
      null,
      "https://ogespplxqsicwgolypxi.supabase.co/storage/v1/object/public/channel-assets/a.jpg",
    );
    expect(legacyFallback).toBe(
      "https://ogespplxqsicwgolypxi.supabase.co/storage/v1/object/public/channel-assets/a.jpg",
    );

    expect(await resolveChannelImageUrl(null, null)).toBeNull();
    vi.unstubAllEnvs();
  });
});
