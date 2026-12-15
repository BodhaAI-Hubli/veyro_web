type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const COMMENT_RATE_LIMIT_MAP = new Map<string, RateLimitEntry>();
const MAX_ENTRIES = 4_000;

export const COMMENT_LIMIT_PER_MINUTE = 5;
export const COMMENT_LIMIT_PER_DAY = 50;
const MINUTE_WINDOW_MS = 60_000;
const DAY_WINDOW_MS = 86_400_000;

function pruneExpired(now: number): void {
  if (COMMENT_RATE_LIMIT_MAP.size < MAX_ENTRIES) return;
  for (const [key, entry] of COMMENT_RATE_LIMIT_MAP.entries()) {
    if (now > entry.resetAt) {
      COMMENT_RATE_LIMIT_MAP.delete(key);
    }
  }
}

function consumeWindow(
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): boolean {
  pruneExpired(now);

  const current = COMMENT_RATE_LIMIT_MAP.get(key);
  if (!current || now > current.resetAt) {
    COMMENT_RATE_LIMIT_MAP.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (current.count >= limit) {
    return false;
  }

  current.count += 1;
  return true;
}

/**
 * Fixed-window in-memory rate limiter per profile (`5/min` and `50/day`).
 * NOTE: Per-instance only; move to a shared store (e.g. Redis) before multi-instance launch.
 */
export function checkCommentRateLimit(
  profileId: string,
  now = Date.now(),
): { allowed: true } | { allowed: false; message: string } {
  const minuteOk = consumeWindow(
    `comment:min:${profileId}`,
    COMMENT_LIMIT_PER_MINUTE,
    MINUTE_WINDOW_MS,
    now,
  );
  if (!minuteOk) {
    return {
      allowed: false,
      message: "You are commenting too fast. Please wait a minute before posting again.",
    };
  }

  const dayOk = consumeWindow(
    `comment:day:${profileId}`,
    COMMENT_LIMIT_PER_DAY,
    DAY_WINDOW_MS,
    now,
  );
  if (!dayOk) {
    return {
      allowed: false,
      message: "Daily comment limit reached (50 per day). Please try again tomorrow.",
    };
  }

  return { allowed: true };
}

export function resetCommentRateLimitsForTests(): void {
  COMMENT_RATE_LIMIT_MAP.clear();
}
