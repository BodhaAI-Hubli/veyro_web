import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSend, mockGetSignedUrl, mockS3Instances } = vi.hoisted(() => ({
  mockSend: vi.fn(),
  mockGetSignedUrl: vi.fn(),
  mockS3Instances: [] as Array<{
    config: { credentials?: { accessKeyId?: string; secretAccessKey?: string } };
    send: ReturnType<typeof vi.fn>;
  }>,
}));

vi.mock("server-only", () => ({}));

vi.mock("@aws-sdk/client-s3", () => {
  class MockS3Client {
    config: { credentials?: { accessKeyId?: string; secretAccessKey?: string } };
    send = mockSend;
    constructor(config: {
      credentials?: { accessKeyId?: string; secretAccessKey?: string };
    }) {
      this.config = config;
      mockS3Instances.push(this);
    }
  }
  class MockCommand {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  }
  return {
    S3Client: MockS3Client,
    CreateMultipartUploadCommand: MockCommand,
    UploadPartCommand: MockCommand,
    CompleteMultipartUploadCommand: MockCommand,
    AbortMultipartUploadCommand: MockCommand,
    PutObjectCommand: MockCommand,
    GetObjectCommand: MockCommand,
    HeadObjectCommand: MockCommand,
    ListPartsCommand: MockCommand,
    CopyObjectCommand: MockCommand,
    DeleteObjectCommand: MockCommand,
  };
});

vi.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: mockGetSignedUrl,
}));

vi.stubEnv("B2_ENDPOINT", "https://s3.us-west-004.backblazeb2.com");
vi.stubEnv("B2_REGION", "us-west-004");
vi.stubEnv("B2_BUCKET_NAME", "veyro-media-test");
vi.stubEnv("B2_PUBLIC_BUCKET_NAME", "veyro-channel-images-test");
vi.stubEnv("B2_KEY_ID", "test-key-id");
vi.stubEnv("B2_APPLICATION_KEY", "test-app-key");

const b2 = await import("./b2");

describe("lib/b2 thumbnail helpers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes and validates allowed thumbnail MIME types", () => {
    expect(b2.MAX_THUMBNAIL_SIZE).toBe(2 * 1024 * 1024);
    expect(b2.isAllowedThumbnailType("image/jpeg")).toBe(true);
    expect(b2.isAllowedThumbnailType("IMAGE/PNG; charset=utf-8")).toBe(true);
    expect(b2.isAllowedThumbnailType("image/webp")).toBe(true);
    expect(b2.isAllowedThumbnailType("image/gif")).toBe(false);
    expect(b2.isAllowedThumbnailType("video/mp4")).toBe(false);
  });

  it("builds pending thumbnail keys and validates promotion ownership", () => {
    const profileId = "11111111-1111-4111-8111-111111111111";
    const videoId = "22222222-2222-4222-8222-222222222222";
    const fileId = "33333333-3333-4333-8333-333333333333";

    const pendingKey = b2.buildPendingThumbnailKey(
      profileId,
      videoId,
      fileId,
      "image/webp",
    );
    expect(pendingKey).toBe(
      `thumbnails/pending/${profileId}/${videoId}/${fileId}.webp`,
    );

    expect(
      b2.resolveVerifiedThumbnailDestination(pendingKey, profileId, videoId),
    ).toBe(`thumbnails/${profileId}/${videoId}/${fileId}.webp`);

    // Cross-user or invalid filenames are rejected
    expect(
      b2.resolveVerifiedThumbnailDestination(
        pendingKey,
        "99999999-9999-4999-8999-999999999999",
        videoId,
      ),
    ).toBeNull();
    expect(
      b2.resolveVerifiedThumbnailDestination(
        `thumbnails/pending/${profileId}/${videoId}/../secret.jpg`,
        profileId,
        videoId,
      ),
    ).toBeNull();
  });

  it("creates signed thumbnail PUT and GET URLs and rejects invalid types", async () => {
    mockGetSignedUrl.mockResolvedValue("https://signed.example.com/thumb");

    const uploadUrl = await b2.createThumbnailUploadUrl(
      "thumbnails/pending/p/v/f.jpg",
      "image/jpeg",
    );
    expect(uploadUrl).toBe("https://signed.example.com/thumb");
    expect(mockGetSignedUrl).toHaveBeenCalledTimes(1);

    await expect(
      b2.createThumbnailUploadUrl("thumbnails/pending/p/v/f.svg", "image/svg+xml"),
    ).rejects.toThrow("Unsupported thumbnail content type.");

    const viewUrl = await b2.createThumbnailPlaybackUrl("thumbnails/p/v/f.jpg");
    expect(viewUrl).toBe("https://signed.example.com/thumb");
  });

  it("verifies and promotes thumbnail objects from pending to verified prefix", async () => {
    mockSend.mockResolvedValueOnce({
      ContentLength: 102400,
      ContentType: "image/jpeg",
    });

    const head = await b2.verifyThumbnailObject("thumbnails/pending/p/v/f.jpg");
    expect(head).toEqual({
      exists: true,
      contentLength: 102400,
      contentType: "image/jpeg",
    });

    mockSend.mockResolvedValue({});
    await b2.promoteThumbnailObject(
      "thumbnails/pending/p/v/f.jpg",
      "thumbnails/p/v/f.jpg",
    );
    expect(mockSend).toHaveBeenCalledTimes(3); // 1 head + copy + delete
  });

  it("uses 5MB multipart part size and lists paginated uploaded parts for resume", async () => {
    expect(b2.MULTIPART_PART_SIZE).toBe(5 * 1024 * 1024);

    mockSend
      .mockResolvedValueOnce({
        IsTruncated: true,
        NextPartNumberMarker: "2",
        Parts: [
          { PartNumber: 2, ETag: '"etag-2"', Size: 5242880 },
          { PartNumber: 1, ETag: '"etag-1"', Size: 5242880 },
        ],
      })
      .mockResolvedValueOnce({
        IsTruncated: false,
        Parts: [{ PartNumber: 3, ETag: '"etag-3"', Size: 102400 }],
      });

    const parts = await b2.listUploadedVideoParts("videos/p/v", "upload-123");

    expect(mockSend).toHaveBeenCalledTimes(2);
    expect(parts).toEqual([
      { PartNumber: 1, ETag: '"etag-1"', Size: 5242880 },
      { PartNumber: 2, ETag: '"etag-2"', Size: 5242880 },
      { PartNumber: 3, ETag: '"etag-3"', Size: 102400 },
    ]);
  });

  it("rewrites upload presigned URLs to B2_PROXY_BASE_URL while gating playback behind B2_PROXY_PLAYBACK", async () => {
    const rawUploadUrl =
      "https://s3.us-west-004.backblazeb2.com/veyro-media-test/videos/p/v?partNumber=1&uploadId=u1&X-Amz-Expires=600&X-Amz-Signature=sig";
    const rawPlaybackUrl =
      "https://s3.us-west-004.backblazeb2.com/veyro-media-test/videos/p/v?X-Amz-Expires=3600&X-Amz-Signature=sig2";

    // Proxy disabled by default
    expect(b2.rewritePresignedUrlForProxy(rawUploadUrl, "upload")).toBe(
      rawUploadUrl,
    );

    vi.stubEnv("B2_PROXY_BASE_URL", "https://upload.veyro.in/");
    vi.stubEnv("B2_PROXY_PLAYBACK", "");

    // Upload URLs rewrite origin; playback stays on B2 while B2_PROXY_PLAYBACK is off
    mockGetSignedUrl.mockResolvedValueOnce(rawUploadUrl);
    const proxiedPartUrl = await b2.createVideoPartUploadUrl(
      "videos/p/v",
      "u1",
      1,
    );
    expect(proxiedPartUrl).toBe(
      "https://upload.veyro.in/veyro-media-test/videos/p/v?partNumber=1&uploadId=u1&X-Amz-Expires=600&X-Amz-Signature=sig",
    );

    mockGetSignedUrl.mockResolvedValueOnce(rawPlaybackUrl);
    expect(await b2.createVideoPlaybackUrl("videos/p/v")).toBe(rawPlaybackUrl);

    // Enable playback proxy flag
    vi.stubEnv("B2_PROXY_PLAYBACK", "true");
    mockGetSignedUrl.mockResolvedValueOnce(rawPlaybackUrl);
    expect(await b2.createVideoPlaybackUrl("videos/p/v")).toBe(
      "https://upload.veyro.in/veyro-media-test/videos/p/v?X-Amz-Expires=3600&X-Amz-Signature=sig2",
    );

    vi.unstubAllEnvs();
  });

  it("validates channel image prefixes, uses public bucket with Cache-Control, and reads header bytes", async () => {
    vi.stubEnv("B2_PUBLIC_BUCKET_NAME", "veyro-channel-images-test");
    expect(b2.MAX_AVATAR_SIZE).toBe(2 * 1024 * 1024);
    expect(b2.MAX_BANNER_SIZE).toBe(4 * 1024 * 1024);
    expect(b2.getMaxChannelImageSize("avatar")).toBe(2 * 1024 * 1024);
    expect(b2.getMaxChannelImageSize("banner")).toBe(4 * 1024 * 1024);

    const pId = "11111111-1111-4111-8111-111111111111";
    const fId = "33333333-3333-4333-8333-333333333333";
    const pending = b2.buildPendingChannelImageKey(pId, "banner", fId, "image/webp");
    const dest = `channel-images/${pId}/banner/${fId}.webp`;
    expect(pending).toBe(`channel-images/pending/${pId}/banner/${fId}.webp`);
    expect(b2.resolveVerifiedChannelImageDestination(pending, pId, "banner")).toBe(dest);
    expect(b2.resolveVerifiedChannelImageDestination(pending, pId, "avatar")).toBeNull();
    expect(
      b2.resolveVerifiedChannelImageDestination(
        `channel-images/pending/${pId}/banner/../evil.webp`,
        pId,
        "banner",
      ),
    ).toBeNull();

    // Never allow videos or thumbnails in the public bucket helpers
    await expect(
      b2.createChannelImageUploadUrl("videos/p/v.mp4", "image/webp", 1024),
    ).rejects.toThrow("Only channel-images/ keys are allowed");

    mockGetSignedUrl.mockResolvedValueOnce("https://signed.example.com/public-put");
    await b2.createChannelImageUploadUrl(pending, "image/webp", 2048);
    const putCommandArg = mockGetSignedUrl.mock.calls[0]?.[1] as {
      input: Record<string, unknown>;
    };
    expect(putCommandArg.input).toMatchObject({
      Bucket: "veyro-channel-images-test",
      Key: pending,
      ContentType: "image/webp",
      ContentLength: 2048,
      CacheControl: b2.CHANNEL_IMAGE_CACHE_CONTROL,
    });

    mockSend.mockResolvedValueOnce({
      Body: {
        transformToByteArray: async () =>
          new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
      },
    });
    const bytes = await b2.readStorageObjectHeaderBytes(pending, 12);
    expect(bytes).toHaveLength(12);
    expect(bytes[0]).toBe(0xff);
    expect(bytes[1]).toBe(0xd8);
    expect(bytes[2]).toBe(0xff);
    expect(mockSend.mock.calls[0]?.[0]?.input).toMatchObject({
      Bucket: "veyro-channel-images-test",
      Key: pending,
    });

    mockSend.mockResolvedValue({});
    await b2.promoteChannelImageObject(pending, dest, "image/webp");
    expect(mockSend.mock.calls[1]?.[0]?.input).toMatchObject({
      Bucket: "veyro-channel-images-test",
      Key: dest,
      CopySource: encodeURI(`veyro-channel-images-test/${pending}`),
      MetadataDirective: "REPLACE",
      ContentType: "image/webp",
      CacheControl: b2.CHANNEL_IMAGE_CACHE_CONTROL,
    });
    expect(mockSend.mock.calls[2]?.[0]?.input).toMatchObject({
      Bucket: "veyro-channel-images-test",
      Key: pending,
    });

    await b2.deleteChannelImageObject(dest);
    expect(mockSend.mock.calls[3]?.[0]?.input).toMatchObject({
      Bucket: "veyro-channel-images-test",
      Key: dest,
    });
  });

  it("uses dedicated B2_PUBLIC_IMAGES_* credentials when set and falls back to B2_KEY_ID / B2_APPLICATION_KEY when unset", async () => {
    const pId = "11111111-1111-4111-8111-111111111111";
    const fId = "33333333-3333-4333-8333-333333333333";
    const pending = b2.buildPendingChannelImageKey(pId, "avatar", fId, "image/png");
    const privateClient = mockS3Instances[0];
    expect(privateClient?.config.credentials).toEqual({
      accessKeyId: "test-key-id",
      secretAccessKey: "test-app-key",
    });

    vi.stubEnv("B2_PUBLIC_BUCKET_NAME", "veyro-public-images");
    vi.stubEnv("B2_PUBLIC_IMAGES_KEY_ID", "");
    vi.stubEnv("B2_PUBLIC_IMAGES_APPLICATION_KEY", "");
    mockGetSignedUrl.mockResolvedValue("https://signed.example.com/put");

    // Fallback when dedicated public keys are unset -> uses private client
    await b2.createChannelImageUploadUrl(pending, "image/png", 1024);
    expect(mockGetSignedUrl.mock.calls[0]?.[0]).toBe(privateClient);

    // Dedicated public keys set -> creates and uses separate public client
    const countBefore = mockS3Instances.length;
    vi.stubEnv("B2_PUBLIC_IMAGES_KEY_ID", "public-key-id");
    vi.stubEnv("B2_PUBLIC_IMAGES_APPLICATION_KEY", "public-app-key");

    await b2.createChannelImageUploadUrl(pending, "image/png", 1024);
    expect(mockS3Instances.length).toBe(countBefore + 1);
    const publicClient = mockS3Instances[mockS3Instances.length - 1];
    expect(publicClient?.config.credentials).toEqual({
      accessKeyId: "public-key-id",
      secretAccessKey: "public-app-key",
    });
    expect(mockGetSignedUrl.mock.calls[1]?.[0]).toBe(publicClient);

    // Private video/thumbnail operations still strictly use the private client
    await b2.createThumbnailUploadUrl("thumbnails/pending/p/v/f.jpg", "image/jpeg");
    expect(mockGetSignedUrl.mock.calls[2]?.[0]).toBe(privateClient);

    vi.unstubAllEnvs();
  });
});
