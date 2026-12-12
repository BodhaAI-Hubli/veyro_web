import { describe, expect, it, vi } from "vitest";
import {
  handleProxyRequest,
  hasPresignedQueryParams,
  isValidBucketObjectPath,
  parseAllowedOrigins,
} from "./worker.js";

const ENV = {
  B2_ORIGIN_HOST: "s3.us-west-004.backblazeb2.com",
  B2_BUCKET_NAME: "veyro-media",
  ALLOWED_ORIGINS: "http://localhost:3000, https://veyro.in, *",
};

const VALID_QUERY =
  "X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=abc%2F20261205%2Fus-west-004%2Fs3%2Faws4_request&X-Amz-Date=20261205T000000Z&X-Amz-Expires=600&X-Amz-SignedHeaders=host&X-Amz-Signature=deadbeef";

describe("infra/cloudflare-b2-proxy/worker", () => {
  it("parses ALLOWED_ORIGINS and ignores any wildcard entries", () => {
    const origins = parseAllowedOrigins(ENV.ALLOWED_ORIGINS);
    expect(origins.has("http://localhost:3000")).toBe(true);
    expect(origins.has("https://veyro.in")).toBe(true);
    expect(origins.has("*")).toBe(false);
  });

  it("validates bucket paths and presigned query parameters", () => {
    expect(
      isValidBucketObjectPath("/veyro-media/videos/p1/v1", "veyro-media"),
    ).toBe(true);
    expect(
      isValidBucketObjectPath("/other-bucket/videos/p1/v1", "veyro-media"),
    ).toBe(false);
    expect(isValidBucketObjectPath("/veyro-media/", "veyro-media")).toBe(false);
    expect(
      isValidBucketObjectPath("/veyro-media/../secret", "veyro-media"),
    ).toBe(false);

    expect(hasPresignedQueryParams(new URLSearchParams(VALID_QUERY))).toBe(true);
    expect(
      hasPresignedQueryParams(
        new URLSearchParams("X-Amz-Signature=a&X-Amz-Credential=b"),
      ),
    ).toBe(false);
  });

  it("rejects disallowed HTTP methods with 405", async () => {
    const fetchMock = vi.fn();
    const res = await handleProxyRequest(
      new Request(`https://proxy.veyro.in/veyro-media/videos/p1/v1?${VALID_QUERY}`, {
        method: "DELETE",
      }),
      ENV,
      fetchMock,
    );

    expect(res.status).toBe(405);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects wrong bucket paths and missing presigned params with 403", async () => {
    const fetchMock = vi.fn();

    const wrongBucket = await handleProxyRequest(
      new Request(`https://proxy.veyro.in/other-bucket/key?${VALID_QUERY}`, {
        method: "PUT",
      }),
      ENV,
      fetchMock,
    );
    expect(wrongBucket.status).toBe(403);

    const missingSig = await handleProxyRequest(
      new Request("https://proxy.veyro.in/veyro-media/videos/p1/v1", {
        method: "PUT",
      }),
      ENV,
      fetchMock,
    );
    expect(missingSig.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("handles OPTIONS preflight strictly for ALLOWED_ORIGINS and exposes ETag", async () => {
    const fetchMock = vi.fn();

    const blockedPreflight = await handleProxyRequest(
      new Request(`https://proxy.veyro.in/veyro-media/videos/p1/v1?${VALID_QUERY}`, {
        method: "OPTIONS",
        headers: { Origin: "https://evil.example.com" },
      }),
      ENV,
      fetchMock,
    );
    expect(blockedPreflight.status).toBe(403);
    expect(blockedPreflight.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const allowedPreflight = await handleProxyRequest(
      new Request(`https://proxy.veyro.in/veyro-media/videos/p1/v1?${VALID_QUERY}`, {
        method: "OPTIONS",
        headers: { Origin: "http://localhost:3000" },
      }),
      ENV,
      fetchMock,
    );
    expect(allowedPreflight.status).toBe(204);
    expect(allowedPreflight.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://localhost:3000",
    );
    expect(allowedPreflight.headers.get("Access-Control-Expose-Headers")).toBe(
      "ETag",
    );
    expect(allowedPreflight.headers.get("Access-Control-Max-Age")).toBe("3600");
    expect(allowedPreflight.headers.get("Cache-Control")).toContain("max-age=3600");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("forwards PUT with Host, only allowed headers, verbatim search, and ETag exposure", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(null, {
        status: 200,
        headers: {
          ETag: '"part-etag-1"',
          "x-amz-request-id": "ignored",
        },
      }),
    );

    const incomingUrl = `https://veyro-b2-proxy.example.workers.dev/veyro-media/videos/p1/v1?${VALID_QUERY}`;
    const res = await handleProxyRequest(
      new Request(incomingUrl, {
        method: "PUT",
        headers: {
          Origin: "http://localhost:3000",
          "Content-Type": "video/mp4",
          "Content-Length": "5242880",
          Cookie: "secret=should-not-forward",
          "X-Custom-Header": "should-not-forward",
        },
        body: "chunk-bytes",
      }),
      ENV,
      fetchMock,
    );

    expect(res.status).toBe(200);
    expect(res.headers.get("ETag")).toBe('"part-etag-1"');
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://localhost:3000",
    );
    expect(res.headers.get("Access-Control-Expose-Headers")).toBe("ETag");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [targetUrl, init] = fetchMock.mock.calls[0];
    expect(targetUrl).toBe(
      `https://s3.us-west-004.backblazeb2.com/veyro-media/videos/p1/v1?${VALID_QUERY}`,
    );
    expect(init.method).toBe("PUT");
    expect(init.headers.get("Host")).toBe("s3.us-west-004.backblazeb2.com");
    expect(init.headers.get("Content-Type")).toBe("video/mp4");
    expect(init.headers.get("Content-Length")).toBe("5242880");
    expect(init.headers.get("Cookie")).toBeNull();
    expect(init.headers.get("Origin")).toBeNull();
    expect(init.headers.get("X-Custom-Header")).toBeNull();
  });
});
