import { createHmac } from "node:crypto";
import { headers } from "next/headers";

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const RATE_LIMIT_MAP = new Map<string, RateLimitEntry>();
const MAX_ENTRIES = 4_000;
let warnedMissingSecret = false;

function pruneExpiredEntries(now: number): void {
  if (RATE_LIMIT_MAP.size < MAX_ENTRIES) return;
  for (const [entryKey, entry] of RATE_LIMIT_MAP.entries()) {
    if (now > entry.resetAt) {
      RATE_LIMIT_MAP.delete(entryKey);
    }
  }
}

/**
 * Fixed-window in-memory rate limiter (per server instance).
 * NOTE: Must move to a shared store (e.g. Redis) before multi-instance launch.
 */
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

/**
 * Resolve VIEW_HASH_SECRET, failing closed in production if missing and falling back
 * to a clearly marked dev-only secret with a warning in non-production environments.
 */
export function getViewHashSecret(): string | null {
  const configured = process.env.VIEW_HASH_SECRET?.trim();
  if (configured) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    console.error(
      "[VEYRO] VIEW_HASH_SECRET is not configured in production; failing view tracking closed.",
    );
    return null;
  }

  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[VEYRO] VIEW_HASH_SECRET is unset; using dev-only fallback secret.",
    );
  }

  return "veyro-dev-only-view-hash-secret";
}

/** Hash an opaque first-party viewer cookie token with VIEW_HASH_SECRET (64-char hex). */
export function hashViewerToken(cookieToken: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`viewer:${cookieToken}`)
    .digest("hex");
}

/** Salt-hash the cookie token with a daily UTC date rotation (YYYY-MM-DD). */
export function hashDailySessionId(
  cookieToken: string,
  secret: string,
  now = new Date(),
): string {
  const utcDay = now.toISOString().slice(0, 10);
  return createHmac("sha256", secret)
    .update(`session:${utcDay}:${cookieToken}`)
    .digest("hex");
}

/** Hash an incoming request IP with VIEW_HASH_SECRET (never stores or logs raw IP). */
export function hashClientIp(rawIp: string, secret: string): string {
  return createHmac("sha256", secret)
    .update(`ip:${rawIp}`)
    .digest("hex");
}

/** Read and hash the client IP from request headers; returns null if unavailable. */
export async function getHashedClientIp(secret: string): Promise<string | null> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    const rawIp = forwarded
      ? forwarded.split(",")[0]?.trim()
      : headerList.get("x-real-ip")?.trim();

    if (!rawIp) return null;
    return hashClientIp(rawIp, secret);
  } catch {
    return null;
  }
}

export function resetViewRateLimitsForTests(): void {
  RATE_LIMIT_MAP.clear();
  warnedMissingSecret = false;
}
