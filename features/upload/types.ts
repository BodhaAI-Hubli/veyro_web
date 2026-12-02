import type { VideoAudience, VideoVisibility } from "@/features/videos/types";

export type UploadStepId = "details" | "earnings" | "visibility";

export type EarningsPreference = "enabled" | "disabled";

export type UploadSessionStatus = "initiated" | "completed" | "aborted";

export interface VideoUploadSession {
  video_id: string;
  storage_key: string;
  b2_upload_id: string;
  expected_size: number;
  mime_type: string;
  status: UploadSessionStatus;
}

export interface UploadDraftMetadata {
  title: string;
  description: string;
  category: string;
  language: string;
  audience: VideoAudience | "";
  visibility: VideoVisibility;
  tags: string[];
  earnings: EarningsPreference;
}

export interface UploadProgress {
  uploadedBytes: number;
  totalBytes: number;
  percentage: number;
}
