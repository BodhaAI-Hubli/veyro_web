import { createHash } from "node:crypto";
import { headers } from "next/headers";

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const RATE_LIMIT_MAP = new Map<string, RateLimitEntry>();
const MAX_ENTRIES = 2_000;

function pruneExpiredEntries(now: number): void {
  if (RATE_LIMIT_MAP.size < MAX_ENTRIES) return;

  for (const [entryKey, entry] of RATE_LIMIT_MAP.entries()) {
    if (now > entry.resetAt) {
      RATE_LIMIT_MAP.delete(entryKey);
    }
  }
}

/** Fixed-window in-memory rate limiter with bounded storage. */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): boolean {
  pruneExpiredEntries(now);

  const existing = RATE_LIMIT_MAP.get(key);
  if (!existing || now > existing.resetAt) {
    RATE_LIMIT_MAP.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (existing.count >= limit) {
    return false;
  }

  existing.count += 1;
  return true;
}

export function resetRateLimitsForTests(): void {
  RATE_LIMIT_MAP.clear();
}

/** Hash raw anonymous viewer cookie tokens into a 64-char hex digest (no raw PII stored). */
export function hashViewerToken(rawToken: string): string {
  const domainSecret = process.env.CLERK_SECRET_KEY ?? "veyro-anon-viewer";
  return createHash("sha256")
    .update(`${domainSecret}:${rawToken}`)
    .digest("hex");
}

/** Build a client rate-limit identifier preferring Clerk userId over hashed request IP. */
export async function getClientRateLimitKey(
  userId: string | null | undefined,
): Promise<string> {
  if (userId) {
    return `user_${userId}`;
  }

  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    const rawIp = forwarded
      ? forwarded.split(",")[0]?.trim()
      : headerList.get("x-real-ip")?.trim();

    if (rawIp) {
      return `ip_${hashViewerToken(rawIp).slice(0, 16)}`;
    }
  } catch {
    // Fallback when request headers are unavailable (e.g. unit tests)
  }

  return "anonymous_client";
}
