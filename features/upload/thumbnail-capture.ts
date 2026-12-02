export const THUMBNAIL_MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export const THUMBNAIL_ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export function validateThumbnailFile(file: {
  type: string;
  size: number;
}): string | null {
  const normalizedType = file.type.split(";")[0].trim().toLowerCase();

  if (
    !(THUMBNAIL_ALLOWED_MIME_TYPES as readonly string[]).includes(
      normalizedType,
    )
  ) {
    return "Choose a JPG, PNG, or WebP image.";
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return "Selected thumbnail file is empty.";
  }

  if (file.size > THUMBNAIL_MAX_BYTES) {
    return "Thumbnail must be 2 MB or smaller.";
  }

  return null;
}

export function getCaptureTimestampSeconds(durationSeconds: number): number {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return 0;
  }

  if (durationSeconds >= 1.2) {
    return 1;
  }

  return Math.max(0.1, Number((durationSeconds * 0.5).toFixed(2)));
}

export function computeThumbnailDimensions(
  sourceWidth: number,
  sourceHeight: number,
  maxWidth = 1280,
  maxHeight = 720,
): { width: number; height: number } {
  if (
    !Number.isFinite(sourceWidth) ||
    !Number.isFinite(sourceHeight) ||
    sourceWidth <= 0 ||
    sourceHeight <= 0
  ) {
    return { width: maxWidth, height: maxHeight };
  }

  const ratio = Math.min(1, maxWidth / sourceWidth, maxHeight / sourceHeight);

  return {
    width: Math.max(1, Math.round(sourceWidth * ratio)),
    height: Math.max(1, Math.round(sourceHeight * ratio)),
  };
}

/**
 * Capture a JPEG frame (~1 second in) from a local video File in the browser.
 * Returns null cleanly if browser APIs are unavailable or frame decoding fails.
 */
export async function captureVideoThumbnail(
  videoFile: File,
): Promise<File | null> {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    return null;
  }

  const objectUrl = URL.createObjectURL(videoFile);

  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        reject(new Error("Timed out reading video metadata."));
      }, 8000);

      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        reject(new Error("Could not decode video metadata."));
      };
    });

    const targetTime = getCaptureTimestampSeconds(video.duration);

    if (targetTime > 0) {
      await new Promise<void>((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          reject(new Error("Timed out seeking video frame."));
        }, 8000);

        video.onseeked = () => {
          window.clearTimeout(timeout);
          resolve();
        };
        video.onerror = () => {
          window.clearTimeout(timeout);
          reject(new Error("Could not seek video frame."));
        };

        video.currentTime = targetTime;
      });
    }

    const { width, height } = computeThumbnailDimensions(
      video.videoWidth,
      video.videoHeight,
    );

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext("2d");
    if (!context) {
      return null;
    }

    context.drawImage(video, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/jpeg", 0.85);
    });

    if (!blob || blob.size <= 0 || blob.size > THUMBNAIL_MAX_BYTES) {
      return null;
    }

    return new File([blob], "thumbnail.jpg", { type: "image/jpeg" });
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
