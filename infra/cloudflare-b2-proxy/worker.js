const ALLOWED_METHODS = new Set(["PUT", "GET", "HEAD", "OPTIONS"]);
const REQUIRED_PRESIGNED_PARAMS = [
  "X-Amz-Signature",
  "X-Amz-Credential",
  "X-Amz-Expires",
];
const FORWARDED_REQUEST_HEADERS = ["content-type", "content-length", "range"];
const FORWARDED_RESPONSE_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "etag",
  "last-modified",
  "cache-control",
];

export function parseAllowedOrigins(rawOrigins) {
  if (typeof rawOrigins !== "string") {
    return new Set();
  }

  const origins = new Set();
  for (const entry of rawOrigins.split(",")) {
    const trimmed = entry.trim();
    if (trimmed && trimmed !== "*" && !trimmed.includes("*")) {
      origins.add(trimmed);
    }
  }
  return origins;
}

export function isValidBucketObjectPath(pathname, bucketName) {
  if (!bucketName || typeof pathname !== "string") {
    return false;
  }

  const expectedPrefix = `/${bucketName}/`;
  if (!pathname.startsWith(expectedPrefix)) {
    return false;
  }

  const objectKey = pathname.slice(expectedPrefix.length);
  if (
    !objectKey ||
    objectKey.includes("..") ||
    objectKey.includes("\\")
  ) {
    return false;
  }

  return true;
}

export function hasPresignedQueryParams(searchParams) {
  return REQUIRED_PRESIGNED_PARAMS.every((param) => {
    const value = searchParams.get(param);
    return typeof value === "string" && value.trim().length > 0;
  });
}

function normalizeOriginHost(rawHost) {
  if (typeof rawHost !== "string") return "";
  return rawHost
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
}

function extractVerbatimPathAndQuery(rawUrl, parsedOriginLength) {
  return rawUrl.slice(parsedOriginLength);
}

function buildCorsHeaders(allowedOrigin) {
  const headers = new Headers();
  if (allowedOrigin) {
    headers.set("Access-Control-Allow-Origin", allowedOrigin);
    headers.set("Vary", "Origin");
    headers.set("Access-Control-Expose-Headers", "ETag");
  }
  return headers;
}

function textErrorResponse(message, status, allowedOrigin = null, extraHeaders = {}) {
  const headers = buildCorsHeaders(allowedOrigin);
  headers.set("Content-Type", "text/plain; charset=utf-8");
  for (const [key, value] of Object.entries(extraHeaders)) {
    headers.set(key, value);
  }
  return new Response(message, { status, headers });
}

export async function handleProxyRequest(request, env, fetchFn = fetch) {
  if (!ALLOWED_METHODS.has(request.method)) {
    return textErrorResponse("Method Not Allowed", 405, null, {
      Allow: "PUT, GET, HEAD, OPTIONS",
    });
  }

  const bucketName =
    typeof env?.B2_BUCKET_NAME === "string" ? env.B2_BUCKET_NAME.trim() : "";
  const originHost = normalizeOriginHost(env?.B2_ORIGIN_HOST);

  if (!bucketName || !originHost) {
    return textErrorResponse("Proxy configuration incomplete", 500);
  }

  const allowedOrigins = parseAllowedOrigins(env?.ALLOWED_ORIGINS);
  const requestOrigin = request.headers.get("Origin");
  const isOriginAllowed = Boolean(
    requestOrigin && allowedOrigins.has(requestOrigin),
  );

  // Reject any request carrying a disallowed Origin immediately.
  if (requestOrigin && !isOriginAllowed) {
    return textErrorResponse("Origin Not Allowed", 403);
  }

  let incomingUrl;
  try {
    incomingUrl = new URL(request.url);
  } catch {
    return textErrorResponse("Invalid URL", 403);
  }

  if (!isValidBucketObjectPath(incomingUrl.pathname, bucketName)) {
    return textErrorResponse(
      "Forbidden: invalid bucket path",
      403,
      isOriginAllowed ? requestOrigin : null,
    );
  }

  if (!hasPresignedQueryParams(incomingUrl.searchParams)) {
    return textErrorResponse(
      "Forbidden: missing presigned query parameters",
      403,
      isOriginAllowed ? requestOrigin : null,
    );
  }

  // Answer CORS preflight strictly for allowlisted origins.
  if (request.method === "OPTIONS") {
    if (!requestOrigin || !isOriginAllowed) {
      return textErrorResponse("Origin Required", 403);
    }

    const preflightHeaders = buildCorsHeaders(requestOrigin);
    preflightHeaders.set("Access-Control-Allow-Methods", "PUT, GET, HEAD, OPTIONS");
    preflightHeaders.set("Access-Control-Allow-Headers", "Content-Type, Range");
    preflightHeaders.set("Access-Control-Max-Age", "3600");
    preflightHeaders.set("Cache-Control", "public, max-age=3600");

    return new Response(null, {
      status: 204,
      headers: preflightHeaders,
    });
  }

  const pathAndQuery = extractVerbatimPathAndQuery(
    request.url,
    incomingUrl.origin.length,
  );
  const targetUrl = `https://${originHost}${pathAndQuery}`;

  const outgoingHeaders = new Headers();
  outgoingHeaders.set("Host", originHost);

  for (const headerName of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(headerName);
    if (value !== null) {
      outgoingHeaders.set(headerName, value);
    }
  }

  const upstreamResponse = await fetchFn(targetUrl, {
    method: request.method,
    headers: outgoingHeaders,
    ...(request.method === "PUT" ? { body: request.body } : {}),
    redirect: "follow",
  });

  const responseHeaders = buildCorsHeaders(
    isOriginAllowed ? requestOrigin : null,
  );

  for (const headerName of FORWARDED_RESPONSE_HEADERS) {
    const value = upstreamResponse.headers.get(headerName);
    if (value !== null) {
      responseHeaders.set(headerName, value);
    }
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}

const worker = {
  fetch(request, env) {
    return handleProxyRequest(request, env);
  },
};

export default worker;
