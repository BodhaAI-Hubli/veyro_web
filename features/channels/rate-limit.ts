type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const SUBSCRIPTION_RATE_LIMIT_MAP = new Map<string, RateLimitEntry>();
const MAX_ENTRIES = 2_000;

export const SUBSCRIBE_LIMIT_PER_MINUTE = 10;
export const SUBSCRIBE_LIMIT_PER_DAY = 100;
const MINUTE_WINDOW_MS = 60_000;
const DAY_WINDOW_MS = 86_400_000;

function pruneExpired(now: number): void {
  if (SUBSCRIPTION_RATE_LIMIT_MAP.size < MAX_ENTRIES) return;
  for (const [key, entry] of SUBSCRIPTION_RATE_LIMIT_MAP.entries()) {
    if (now > entry.resetAt) {
      SUBSCRIPTION_RATE_LIMIT_MAP.delete(key);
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

  const current = SUBSCRIPTION_RATE_LIMIT_MAP.get(key);
  if (!current || now > current.resetAt) {
    SUBSCRIPTION_RATE_LIMIT_MAP.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (current.count >= limit) {
    return false;
  }

  current.count += 1;
  return true;
}

/**
 * In-memory fixed-window rate limiter per server instance (10/min and 100/day per user)
 * to prevent subscribe/unsubscribe notification spam via `notify_on_subscription`.
 * NOTE: Must be moved to a shared store (e.g. Redis) before multi-instance launch.
 */
export function checkSubscriptionRateLimit(
  userId: string,
  now = Date.now(),
): { allowed: true } | { allowed: false; message: string } {
  const minuteAllowed = consumeWindow(
    `sub:min:${userId}`,
    SUBSCRIBE_LIMIT_PER_MINUTE,
    MINUTE_WINDOW_MS,
    now,
  );
  if (!minuteAllowed) {
    return {
      allowed: false,
      message: "You are updating subscriptions too quickly. Please wait a minute.",
    };
  }

  const dayAllowed = consumeWindow(
    `sub:day:${userId}`,
    SUBSCRIBE_LIMIT_PER_DAY,
    DAY_WINDOW_MS,
    now,
  );
  if (!dayAllowed) {
    return {
      allowed: false,
      message: "Daily subscription change limit reached. Please try again tomorrow.",
    };
  }

  return { allowed: true };
}

export function resetSubscriptionRateLimitsForTests(): void {
  SUBSCRIPTION_RATE_LIMIT_MAP.clear();
}

export const CHANNEL_IMAGE_LIMIT_PER_MINUTE = 15;
export const CHANNEL_IMAGE_LIMIT_PER_DAY = 60;

/**
 * In-memory fixed-window rate limiter per server instance for channel avatar/banner
 * upload signing and completion (15/min, 60/day per user).
 * NOTE: Must be moved to a shared store (e.g. Redis) before multi-instance launch.
 */
export function checkChannelImageRateLimit(
  userId: string,
  now = Date.now(),
): { allowed: true } | { allowed: false; message: string } {
  const minuteAllowed = consumeWindow(
    `chimg:min:${userId}`,
    CHANNEL_IMAGE_LIMIT_PER_MINUTE,
    MINUTE_WINDOW_MS,
    now,
  );
  if (!minuteAllowed) {
    return {
      allowed: false,
      message: "Too many image uploads. Please wait a minute and try again.",
    };
  }

  const dayAllowed = consumeWindow(
    `chimg:day:${userId}`,
    CHANNEL_IMAGE_LIMIT_PER_DAY,
    DAY_WINDOW_MS,
    now,
  );
  if (!dayAllowed) {
    return {
      allowed: false,
      message: "Daily channel image upload limit reached. Please try again tomorrow.",
    };
  }

  return { allowed: true };
}
