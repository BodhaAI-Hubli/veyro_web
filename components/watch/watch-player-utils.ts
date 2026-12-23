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

export type RelatedVideosFilter = "all" | "channel" | "language";

/**
 * Filter already-loaded related videos client-side without extra DB queries.
 */
export function filterRelatedVideos(
  videos: FeedVideo[],
  filter: RelatedVideosFilter,
  context: {
    channelHandle?: string | null;
    language?: string | null;
  },
): FeedVideo[] {
  if (filter === "channel") {
    const targetHandle = context.channelHandle?.trim().toLowerCase();
    if (!targetHandle) return videos;
    return videos.filter((video) => {
      const ch = getVideoChannel(video);
      return ch?.handle?.trim().toLowerCase() === targetHandle;
    });
  }

  if (filter === "language") {
    const targetLang = context.language?.trim().toLowerCase();
    if (!targetLang) return videos;
    return videos.filter(
      (video) => video.language?.trim().toLowerCase() === targetLang,
    );
  }

  return videos;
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
  id: "report";
  label: string;
}

/**
 * Resolve overflow ("...") menu actions on the watch page.
 * Owners cannot report their own video, so Report is omitted for isOwnChannel.
 */
export function getWatchOverflowMenuItems(options: {
  isOwnChannel: boolean;
}): WatchOverflowMenuItem[] {
  const items: WatchOverflowMenuItem[] = [];

  if (!options.isOwnChannel) {
    items.push({ id: "report", label: "Report" });
  }

  return items;
}
