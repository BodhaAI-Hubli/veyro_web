import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSend, mockGetSignedUrl } = vi.hoisted(() => ({
  mockSend: vi.fn(),
  mockGetSignedUrl: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@aws-sdk/client-s3", () => {
  class MockS3Client {
    send = mockSend;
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
});
