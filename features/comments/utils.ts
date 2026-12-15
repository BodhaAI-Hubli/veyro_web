export const MAX_COMMENT_LENGTH = 500;
export const MAX_COMMENT_PAGE_SIZE = 20;

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const CONSECUTIVE_REPEAT_REGEX = /(.)\1{9,}/u;

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validate a plain-text top-level comment body (`1..500` trimmed chars).
 * Spam rules are intentionally generous so normal reactions like "hahahaha" pass.
 */
export function validateCommentInput(
  raw: unknown,
): { ok: true; body: string } | { ok: false; message: string } {
  if (!isPlainRecord(raw)) {
    return { ok: false, message: "Invalid comment request." };
  }

  if (
    "parent_id" in raw &&
    raw.parent_id !== null &&
    raw.parent_id !== undefined
  ) {
    return {
      ok: false,
      message: "Replies are not supported yet.",
    };
  }

  if (typeof raw.body !== "string") {
    return { ok: false, message: "Comment text is required." };
  }

  if (CONTROL_CHARS_REGEX.test(raw.body)) {
    return {
      ok: false,
      message: "Comment contains unsupported control characters.",
    };
  }

  const trimmed = raw.body.trim();
  if (trimmed.length < 1) {
    return { ok: false, message: "Comment cannot be empty." };
  }

  if (trimmed.length > MAX_COMMENT_LENGTH) {
    return {
      ok: false,
      message: `Comment must be ${MAX_COMMENT_LENGTH} characters or less.`,
    };
  }

  // Generous repeated-character spam guard (10+ identical chars in a row or <=2 unique non-space chars over 15+ chars)
  if (CONSECUTIVE_REPEAT_REGEX.test(trimmed)) {
    return {
      ok: false,
      message: "Comment looks like repeated-character spam.",
    };
  }

  const nonSpaceChars = trimmed.replace(/\s+/g, "").toLowerCase();
  if (nonSpaceChars.length >= 15 && new Set(nonSpaceChars).size <= 2) {
    return {
      ok: false,
      message: "Comment looks like repeated-character spam.",
    };
  }

  return { ok: true, body: trimmed };
}

export function clampCommentPage(rawPage: number | string | null | undefined): number {
  const num =
    typeof rawPage === "number"
      ? rawPage
      : typeof rawPage === "string"
        ? Number.parseInt(rawPage, 10)
        : 1;
  return Number.isFinite(num) && num >= 1 ? Math.floor(num) : 1;
}

export function clampCommentPageSize(
  rawSize: number | string | null | undefined,
): number {
  const num =
    typeof rawSize === "number"
      ? rawSize
      : typeof rawSize === "string"
        ? Number.parseInt(rawSize, 10)
        : MAX_COMMENT_PAGE_SIZE;
  if (!Number.isFinite(num)) return MAX_COMMENT_PAGE_SIZE;
  return Math.max(1, Math.min(MAX_COMMENT_PAGE_SIZE, Math.floor(num)));
}
