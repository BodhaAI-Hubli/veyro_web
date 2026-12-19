import {
  ALLOWED_VIDEO_TYPES,
  MAX_SHORT_SIZE,
  MAX_VIDEO_SIZE,
  type UploadMode,
} from "../types";

export function validateVideoFile(
  file: File,
  mode: UploadMode = "video",
): string | null {
  if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
    return "Please select an H.264 MP4 video.";
  }

  if (file.size <= 0) {
    return "The selected video file is empty.";
  }

  const maxBytes = mode === "short" ? MAX_SHORT_SIZE : MAX_VIDEO_SIZE;
  if (file.size > maxBytes) {
    return mode === "short"
      ? "Short size cannot exceed 50 MB."
      : "Video size cannot exceed 100 MB.";
  }

  return null;
}
