import { ALLOWED_VIDEO_TYPES, MAX_VIDEO_SIZE } from "../types";

export function validateVideoFile(file: File): string | null {
  if (!ALLOWED_VIDEO_TYPES.includes(file.type)) {
    return "Please select an H.264 MP4 video.";
  }

  if (file.size <= 0) {
    return "The selected video file is empty.";
  }

  if (file.size > MAX_VIDEO_SIZE) {
    return "Video size cannot exceed 100 MB.";
  }

  return null;
}
