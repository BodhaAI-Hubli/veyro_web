import { LAUNCH_CITY } from "@/config/hubli-dharwad";
import {
  REGULAR_MAX_SIZE_BYTES,
  SHORT_MAX_SIZE_BYTES,
} from "@/features/upload/video-metadata";

export type UploadMode = "video" | "short";

export type UploadStep = "details" | "earnings" | "visibility";

export type VideoVisibility = "private" | "unlisted" | "public";

export type VideoAudience = "made_for_kids" | "not_made_for_kids";

export type EarningsPreference = "enabled" | "disabled";

export interface UploadDraft {
  title: string;
  description: string;
  category: string;
  language: string;
  audience: VideoAudience | "";
  visibility: VideoVisibility;
  tags: string[];
  region: string | null;
  area: string | null;
  rightsConfirmed: boolean;
  earnings: EarningsPreference;
}

export const INITIAL_UPLOAD_DRAFT: UploadDraft = {
  title: "",
  description: "",
  category: "Other",
  language: "Kannada",
  audience: "",
  visibility: "private",
  tags: [],
  region: LAUNCH_CITY.slug,
  area: null,
  rightsConfirmed: false,
  earnings: "disabled",
};

export const UPLOAD_STEPS: {
  id: UploadStep;
  label: string;
}[] = [
  { id: "details", label: "Details" },
  { id: "earnings", label: "Earnings" },
  { id: "visibility", label: "Visibility" },
];

export const MAX_VIDEO_SIZE = REGULAR_MAX_SIZE_BYTES; // 100MB per MVP budget rule
export const MAX_SHORT_SIZE = SHORT_MAX_SIZE_BYTES; // 50MB per Shorts v1 rule

export const ALLOWED_VIDEO_TYPES = ["video/mp4"];

export function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 Bytes";

  const units = ["Bytes", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );

  const size = bytes / Math.pow(1024, index);

  return `${size.toFixed(2)} ${units[index]}`;
}
