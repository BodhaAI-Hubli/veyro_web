type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const REPORT_RATE_LIMIT_MAP = new Map<string, RateLimitEntry>();
const MAX_ENTRIES = 4_000;

export const REPORT_LIMIT_PER_DAY = 10;
const DAY_WINDOW_MS = 86_400_000;

function pruneExpired(now: number): void {
  if (REPORT_RATE_LIMIT_MAP.size < MAX_ENTRIES) return;
  for (const [key, entry] of REPORT_RATE_LIMIT_MAP.entries()) {
    if (now > entry.resetAt) {
      REPORT_RATE_LIMIT_MAP.delete(key);
    }
  }
}

/**
 * In-memory fixed-window rate limiter (`10/day` per user) to prevent report-queue harassment.
 * NOTE: Per-instance only; move to a shared store (e.g. Redis) before multi-instance launch.
 */
export function checkReportRateLimit(
  userId: string,
  now = Date.now(),
): { allowed: true } | { allowed: false; message: string } {
  pruneExpired(now);

  const key = `report:day:${userId}`;
  const current = REPORT_RATE_LIMIT_MAP.get(key);
  if (!current || now > current.resetAt) {
    REPORT_RATE_LIMIT_MAP.set(key, { count: 1, resetAt: now + DAY_WINDOW_MS });
    return { allowed: true };
  }

  if (current.count >= REPORT_LIMIT_PER_DAY) {
    return {
      allowed: false,
      message: "Daily report limit reached (10 per day). Please try again tomorrow.",
    };
  }

  current.count += 1;
  return { allowed: true };
}

export function resetReportRateLimitsForTests(): void {
  REPORT_RATE_LIMIT_MAP.clear();
}
