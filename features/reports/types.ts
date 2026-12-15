export const REPORT_REASONS = [
  "spam",
  "harassment",
  "hate",
  "sexual_content",
  "violence",
  "copyright",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export type ReportTargetType = "video" | "comment";

export interface SubmitReportInput {
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  note: string;
}

export type SubmitReportResult =
  | { status: "ok"; reportId: string }
  | {
      status:
        | "unauthenticated"
        | "no_profile"
        | "bad_request"
        | "not_found"
        | "duplicate"
        | "rate_limited"
        | "error";
      message: string;
    };
