import { isEffectiveDataSaverEnabled } from "@/components/layout/data-saver";

export type VideoAspectCategory = "landscape" | "square" | "vertical";

/**
 * Classify video dimensions into an adaptive player frame category:
 * - "vertical" for portrait ratios (< 0.85, e.g. 9:16, 4:5)
 * - "square" for near-1:1 ratios (0.85 .. 1.2)
 * - "landscape" for widescreen/default ratios (> 1.2 or unknown)
 */
export function classifyVideoAspectRatio(
  width: number | null | undefined,
  height: number | null | undefined,
): VideoAspectCategory {
  if (
    typeof width !== "number" ||
    typeof height !== "number" ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return "landscape";
  }

  const ratio = width / height;
  if (ratio < 0.85) {
    return "vertical";
  }
  if (height >= width || ratio <= 1.0) {
    return "square";
  }
  return "landscape";
}

import { getVideoChannel, type FeedVideo } from "@/features/videos";

export type RelatedVideosFilter = "all" | "channel" | "region" | "category";

/**
 * Filter already-loaded related videos client-side without extra DB queries.
 * Always enforces public + ready + non-Short eligibility.
 */
export function filterRelatedVideos(
  videos: FeedVideo[],
  filter: RelatedVideosFilter,
  context: {
    channelHandle?: string | null;
    region?: string | null;
    category?: string | null;
  },
): FeedVideo[] {
  const eligible = videos
    .filter(
      (video) =>
        !video.is_short &&
        (!video.visibility || video.visibility === "public") &&
        (!video.status || video.status === "ready"),
    )
    .slice(0, 20);

  if (filter === "channel") {
    const targetHandle = context.channelHandle?.trim().toLowerCase();
    if (!targetHandle) return eligible;
    return eligible.filter((video) => {
      const ch = getVideoChannel(video);
      return ch?.handle?.trim().toLowerCase() === targetHandle;
    });
  }

  if (filter === "region") {
    const targetRegion = context.region?.trim().toLowerCase();
    if (!targetRegion) return eligible;
    return eligible.filter(
      (video) => video.region?.trim().toLowerCase() === targetRegion,
    );
  }

  if (filter === "category") {
    const targetCategory = context.category?.trim().toLowerCase();
    if (!targetCategory) return eligible;
    return eligible.filter(
      (video) => video.category?.trim().toLowerCase() === targetCategory,
    );
  }

  return eligible;
}

export type ShareLinkOutcome =
  | { status: "shared" }
  | { status: "copied" }
  | { status: "aborted" }
  | { status: "failed" };

export interface ShareEnv {
  share?: (data: { title: string; url: string }) => Promise<void>;
  writeText?: (text: string) => Promise<void>;
  execCopy?: (text: string) => boolean;
}

function defaultExecCopy(text: string): boolean {
  if (typeof document === "undefined" || !document.body) return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "name" in error &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

/**
 * Share a watch URL via the Web Share API when supported, falling back to
 * clipboard copy (`navigator.clipboard.writeText` or `execCommand("copy")`).
 */
export async function shareOrCopyLink(
  options: { title: string; url: string },
  env?: ShareEnv,
): Promise<ShareLinkOutcome> {
  const shareFn =
    env && "share" in env
      ? env.share
      : typeof navigator !== "undefined" && typeof navigator.share === "function"
        ? navigator.share.bind(navigator)
        : undefined;

  if (typeof shareFn === "function") {
    try {
      await shareFn({ title: options.title, url: options.url });
      return { status: "shared" };
    } catch (error) {
      if (isAbortError(error)) {
        return { status: "aborted" };
      }
      // Fall through to clipboard copy if share API is unsupported or rejected
    }
  }

  const writeTextFn =
    env && "writeText" in env
      ? env.writeText
      : typeof navigator !== "undefined" &&
          navigator.clipboard &&
          typeof navigator.clipboard.writeText === "function"
        ? navigator.clipboard.writeText.bind(navigator.clipboard)
        : undefined;

  if (typeof writeTextFn === "function") {
    try {
      await writeTextFn(options.url);
      return { status: "copied" };
    } catch {
      // Fall through to legacy execCommand copy
    }
  }

  const execCopyFn = env && "execCopy" in env ? env.execCopy : defaultExecCopy;
  if (typeof execCopyFn === "function" && execCopyFn(options.url)) {
    return { status: "copied" };
  }

  return { status: "failed" };
}

export interface WatchOverflowMenuItem {
  id: "report" | "shortcuts";
  label: string;
}

/**
 * Resolve overflow ("...") menu actions on the watch page.
 * Owners cannot report their own video, so Report is omitted for isOwnChannel.
 */
export function getWatchOverflowMenuItems(options: {
  isOwnChannel: boolean;
}): WatchOverflowMenuItem[] {
  const items: WatchOverflowMenuItem[] = [
    { id: "shortcuts", label: "Keyboard shortcuts (?)" },
  ];

  if (!options.isOwnChannel) {
    items.unshift({ id: "report", label: "Report" });
  }

  return items;
}

export const ALLOWED_PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
export type PlaybackRate = (typeof ALLOWED_PLAYBACK_RATES)[number];

export const WATCH_SPEED_STORAGE_KEY = "veyro:watch:playback-rate";
export const WATCH_THEATER_STORAGE_KEY = "veyro:watch:theater";
export const RESUME_SAVE_INTERVAL_MS = 5_000;
export const RESUME_MIN_SECONDS = 5;
export const RESUME_COMPLETION_RATIO = 0.95;

export function parseSavedPlaybackRate(
  raw: string | null | undefined,
): PlaybackRate {
  if (!raw) return 1;
  const parsed = Number(raw);
  return ALLOWED_PLAYBACK_RATES.includes(parsed as PlaybackRate)
    ? (parsed as PlaybackRate)
    : 1;
}

export function readSavedPlaybackRate(
  storage?: Pick<Storage, "getItem"> | null,
): PlaybackRate {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    if (!store) return 1;
    return parseSavedPlaybackRate(store.getItem(WATCH_SPEED_STORAGE_KEY));
  } catch {
    return 1;
  }
}

export function writeSavedPlaybackRate(
  rate: number,
  storage?: Pick<Storage, "setItem"> | null,
): boolean {
  if (!ALLOWED_PLAYBACK_RATES.includes(rate as PlaybackRate)) {
    return false;
  }
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    if (!store) return false;
    store.setItem(WATCH_SPEED_STORAGE_KEY, String(rate));
    return true;
  } catch {
    return false;
  }
}

export function readSavedTheaterMode(
  storage?: Pick<Storage, "getItem"> | null,
): boolean {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    if (!store) return false;
    return store.getItem(WATCH_THEATER_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeSavedTheaterMode(
  enabled: boolean,
  storage?: Pick<Storage, "setItem"> | null,
): boolean {
  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    if (!store) return false;
    store.setItem(WATCH_THEATER_STORAGE_KEY, enabled ? "1" : "0");
    return true;
  } catch {
    return false;
  }
}

/**
 * Ignore watch keyboard shortcuts when focus is inside a form field or editable surface.
 */
export function shouldIgnoreWatchShortcut(target: EventTarget | null): boolean {
  if (!target || typeof target !== "object") return false;

  const element = target as {
    tagName?: unknown;
    isContentEditable?: unknown;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };

  const tagName =
    typeof element.tagName === "string" ? element.tagName.toUpperCase() : "";

  if (tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT") {
    return true;
  }

  if (element.isContentEditable === true) {
    return true;
  }

  if (typeof element.getAttribute === "function") {
    const contentEditable = element.getAttribute("contenteditable");
    if (contentEditable !== null && contentEditable.toLowerCase() !== "false") {
      return true;
    }
  }

  if (typeof element.closest === "function") {
    if (
      element.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
      )
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Parse ?t= query parameter (integer seconds >= 0); ignore non-integer or invalid values.
 */
export function parseTimestampParam(
  raw: string | string[] | null | undefined,
): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;

  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(parsed) || parsed < 0) return null;

  return parsed;
}

/**
 * Clamp a requested ?t= timestamp against the loaded video duration.
 */
export function clampStartTimeSeconds(
  seconds: number | null | undefined,
  duration: number | null | undefined,
): number | null {
  if (
    typeof seconds !== "number" ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return null;
  }

  const normalized = Math.floor(seconds);
  if (
    typeof duration === "number" &&
    Number.isFinite(duration) &&
    duration > 0
  ) {
    const maxSeek = duration >= 1 ? Math.floor(duration) - 1 : 0;
    return Math.min(normalized, Math.max(0, maxSeek));
  }

  return normalized;
}

export function getResumeStorageKey(videoId: string): string {
  return `veyro:watch:resume:${videoId.trim()}`;
}

export function shouldClearResumePosition(
  currentTime: number,
  duration: number,
): boolean {
  if (
    !Number.isFinite(currentTime) ||
    !Number.isFinite(duration) ||
    duration <= 0
  ) {
    return false;
  }

  return currentTime / duration >= RESUME_COMPLETION_RATIO;
}

export function readSavedResumePosition(
  videoId: string,
  storage?: Pick<Storage, "getItem"> | null,
): number | null {
  if (!videoId.trim()) return null;

  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    if (!store) return null;

    const raw = store.getItem(getResumeStorageKey(videoId));
    if (!raw || !/^\d+$/.test(raw.trim())) return null;

    const parsed = Number.parseInt(raw.trim(), 10);
    if (!Number.isSafeInteger(parsed) || parsed < RESUME_MIN_SECONDS) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedResumePosition(
  videoId: string,
  storage?: Pick<Storage, "removeItem"> | null,
): boolean {
  if (!videoId.trim()) return false;

  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    if (!store) return false;
    store.removeItem(getResumeStorageKey(videoId));
    return true;
  } catch {
    return false;
  }
}

export function writeSavedResumePosition(
  videoId: string,
  currentTime: number,
  duration: number,
  storage?: Pick<Storage, "setItem" | "removeItem"> | null,
): "saved" | "cleared" | "ignored" | "failed" {
  if (!videoId.trim() || !Number.isFinite(currentTime) || currentTime < 0) {
    return "ignored";
  }

  if (shouldClearResumePosition(currentTime, duration)) {
    return clearSavedResumePosition(videoId, storage) ? "cleared" : "failed";
  }

  const seconds = Math.floor(currentTime);
  if (seconds < RESUME_MIN_SECONDS) {
    return "ignored";
  }

  try {
    const store =
      storage !== undefined
        ? storage
        : typeof window !== "undefined"
          ? window.localStorage
          : null;
    if (!store) return "failed";
    store.setItem(getResumeStorageKey(videoId), String(seconds));
    return "saved";
  } catch {
    return "failed";
  }
}

export function getDefaultAutoplayEnabled(env?: {
  saveData?: boolean;
  appDataSaver?: boolean;
} | null): boolean {
  if (env && (typeof env.saveData === "boolean" || typeof env.appDataSaver === "boolean")) {
    return !isEffectiveDataSaverEnabled({
      saveData: env.saveData,
      appDataSaver: env.appDataSaver,
    });
  }

  return !isEffectiveDataSaverEnabled();
}

/**
 * Pick the first Up next video eligible for autoplay:
 * never target a private/unlisted video and never target a Short.
 */
export function pickAutoplayTarget(videos: FeedVideo[]): FeedVideo | null {
  for (const item of videos) {
    if (item.is_short) continue;
    if (item.visibility !== "public") continue;
    if (item.status && item.status !== "ready") continue;
    return item;
  }
  return null;
}

export function buildWatchShareUrl(
  origin: string,
  videoId: string,
  options?: { path?: string; startAtSeconds?: number | null },
): string {
  const basePath = options?.path ?? `/watch/${videoId}`;
  const normalizedOrigin = origin.replace(/\/+$/, "");
  const rawSeconds = options?.startAtSeconds;

  const query =
    typeof rawSeconds === "number" &&
    Number.isFinite(rawSeconds) &&
    rawSeconds >= 0
      ? `?t=${Math.floor(rawSeconds)}`
      : "";

  return `${normalizedOrigin}${basePath}${query}`;
}

export function buildWhatsAppShareUrl(title: string, shareUrl: string): string {
  const message = title.trim() ? `${title.trim()} ${shareUrl}` : shareUrl;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
