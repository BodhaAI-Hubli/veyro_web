export const SHORTS_VIEW_QUALIFIED_MS = 3_000;
export const SHORTS_SIGNED_URL_MAX_AGE_MS = 45 * 60_000;
export const SHORTS_WHEEL_COOLDOWN_MS = 350;

export type ShortSlotRole = "prev" | "current" | "next";
export type ShortPreloadMode = "auto" | "metadata" | "none";

/**
 * Keep the DOM lean by rendering only previous, active, and next Shorts (max 3 items).
 */
export function getVisibleShortIndices(
  activeIndex: number,
  totalItems: number,
): number[] {
  if (!Number.isFinite(totalItems) || totalItems <= 0) {
    return [];
  }

  const clampedActive = Math.max(
    0,
    Math.min(Math.floor(totalItems) - 1, Math.floor(activeIndex)),
  );
  const candidates = [clampedActive - 1, clampedActive, clampedActive + 1];
  return candidates.filter((idx) => idx >= 0 && idx < totalItems);
}

export function getShortSlotRole(
  index: number,
  activeIndex: number,
): ShortSlotRole {
  if (index === activeIndex) return "current";
  return index < activeIndex ? "prev" : "next";
}

/**
 * Preload rules for mobile/Jio bandwidth preservation:
 * - Data Saver ON: "none" everywhere
 * - Current: "auto"
 * - Next: "metadata" only (paired with poster thumbnail)
 * - Previous: "none"
 */
export function getShortPreloadMode(options: {
  role: ShortSlotRole;
  dataSaver: boolean;
}): ShortPreloadMode {
  if (options.dataSaver) {
    return "none";
  }
  if (options.role === "current") {
    return "auto";
  }
  if (options.role === "next") {
    return "metadata";
  }
  return "none";
}

export function shouldAutoplayShort(options: {
  isActive: boolean;
  dataSaver: boolean;
  tabHidden: boolean;
}): boolean {
  return options.isActive && !options.dataSaver && !options.tabHidden;
}

/**
 * Shorts view qualification threshold: 3 seconds of active playback,
 * or 80% of duration (floored at 800ms) for clips shorter than 3.5s.
 */
export function computeShortViewThresholdMs(
  durationSeconds: number | null | undefined,
): number {
  if (
    typeof durationSeconds === "number" &&
    Number.isFinite(durationSeconds) &&
    durationSeconds > 0 &&
    durationSeconds < 3.5
  ) {
    return Math.max(800, Math.floor(durationSeconds * 800));
  }

  return SHORTS_VIEW_QUALIFIED_MS;
}

export function shouldRefreshShortUrl(
  issuedAtMs: number | null | undefined,
  nowMs: number,
  maxAgeMs = SHORTS_SIGNED_URL_MAX_AGE_MS,
): boolean {
  if (typeof issuedAtMs !== "number" || !Number.isFinite(issuedAtMs)) {
    return false;
  }
  return nowMs - issuedAtMs >= maxAgeMs;
}

export function isBrowserDataSaverEnabled(nav?: {
  connection?: { saveData?: boolean };
}): boolean {
  const target =
    nav ??
    (typeof navigator !== "undefined"
      ? (navigator as Navigator & { connection?: { saveData?: boolean } })
      : undefined);
  return Boolean(target?.connection?.saveData);
}
