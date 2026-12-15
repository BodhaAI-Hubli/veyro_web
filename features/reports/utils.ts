import { isUuid } from "@/features/videos/utils";
import {
  REPORT_REASONS,
  type ReportReason,
  type ReportTargetType,
  type SubmitReportInput,
} from "./types";

export const MAX_REPORT_NOTE_LENGTH = 500;

export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  spam: "Spam or misleading",
  harassment: "Harassment or bullying",
  hate: "Hateful or abusive content",
  sexual_content: "Sexual content",
  violence: "Violent or graphic content",
  copyright: "Copyright infringement",
  other: "Other",
};

const VALID_REASONS: ReadonlySet<ReportReason> = new Set(REPORT_REASONS);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function validateReportInput(
  raw: unknown,
): { ok: true; data: SubmitReportInput } | { ok: false; message: string } {
  if (!isPlainRecord(raw)) {
    return { ok: false, message: "Invalid report payload." };
  }

  const targetType =
    typeof raw.targetType === "string"
      ? raw.targetType.trim().toLowerCase()
      : "";
  if (targetType !== "video" && targetType !== "comment") {
    return { ok: false, message: "Reports target videos or comments only." };
  }

  const targetId =
    typeof raw.targetId === "string" ? raw.targetId.trim() : "";
  if (!isUuid(targetId)) {
    return { ok: false, message: "Invalid target identifier." };
  }

  const reason =
    typeof raw.reason === "string" ? raw.reason.trim().toLowerCase() : "";
  if (!VALID_REASONS.has(reason as ReportReason)) {
    return { ok: false, message: "Please select a valid report reason." };
  }

  if (
    raw.note !== undefined &&
    raw.note !== null &&
    typeof raw.note !== "string"
  ) {
    return { ok: false, message: "Report note must be text." };
  }

  const note = typeof raw.note === "string" ? raw.note.trim() : "";
  if (note.length > MAX_REPORT_NOTE_LENGTH) {
    return {
      ok: false,
      message: `Report note must be ${MAX_REPORT_NOTE_LENGTH} characters or less.`,
    };
  }

  return {
    ok: true,
    data: {
      targetType: targetType as ReportTargetType,
      targetId,
      reason: reason as ReportReason,
      note,
    },
  };
}
