import type { UploadDraft } from "@/components/studio/upload/types";

const SIGN_URL_BATCH_SIZE = 12;
const UPLOAD_CONCURRENCY = 3;
const MAX_PART_RETRIES = 3;

export interface MultipartUploadProgress {
  uploadedBytes: number;
  totalBytes: number;
  percentage: number;
}

export interface MultipartUploadResult {
  videoId: string;
  status: "ready";
  visibility: string;
  thumbnailWarning?: string;
}

interface UploadMetadata {
  title: string;
  description: string;
  category: string;
  language: string;
  audience: string;
  visibility: string;
  tags: string[];
}

interface SignedPart {
  partNumber: number;
  uploadUrl: string;
}

interface CompletedPart {
  PartNumber: number;
  ETag: string;
}

interface InitializeResponse {
  success: boolean;
  message?: string;
  video?: {
    id: string;
    status: string;
  };
}

interface MultipartResponse {
  success: boolean;
  partSize: number;
  totalParts: number;
}

interface SignedPartsResponse {
  success: boolean;
  parts: SignedPart[];
}

interface CompleteResponse {
  success: boolean;
  error?: string;
  message?: string;
  thumbnailAttached?: boolean;
  thumbnailWarning?: string;
  video?: {
    id: string;
    status: "ready" | "uploaded";
    visibility: string;
  };
}

interface ThumbnailSignResponse {
  success: boolean;
  uploadUrl?: string;
  thumbnailStorageKey?: string;
  contentType?: string;
  error?: string;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.error ||
        result?.message ||
        `Request failed with status ${response.status}`,
    );
  }

  return result as T;
}

function uploadPart(
  url: string,
  chunk: Blob,
  onProgress: (loaded: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();

    xhr.open("PUT", url);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(event.loaded);
      }
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`B2 part upload failed: HTTP ${xhr.status}`));
        return;
      }

      const etag = xhr.getResponseHeader("ETag");

      if (!etag) {
        reject(
          new Error(
            "ETag missing from B2 response. Check bucket CORS exposeHeaders.",
          ),
        );
        return;
      }

      onProgress(chunk.size);
      resolve(etag);
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading a video part."));
    };

    xhr.onabort = () => {
      reject(new Error("Video part upload was aborted."));
    };

    xhr.ontimeout = () => {
      reject(new Error("Video part upload timed out."));
    };

    xhr.timeout = 15 * 60 * 1000;

    xhr.send(chunk);
  });
}

async function uploadPartWithBackoff(
  url: string,
  chunk: Blob,
  partNumber: number,
  onProgress: (loaded: number) => void,
  maxRetries = MAX_PART_RETRIES,
): Promise<string> {
  let attempt = 0;
  while (true) {
    try {
      return await uploadPart(url, chunk, onProgress);
    } catch (err) {
      attempt++;
      if (attempt > maxRetries) {
        throw new Error(
          `Part ${partNumber} failed after ${maxRetries} retries: ${
            err instanceof Error ? err.message : String(err)
          }`,
        );
      }
      const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

async function uploadOptionalThumbnail(
  videoId: string,
  thumbnailFile: File | null | undefined,
): Promise<{ thumbnailStorageKey?: string; warning?: string }> {
  if (!thumbnailFile) {
    return {};
  }

  try {
    const signed = await apiRequest<ThumbnailSignResponse>(
      `/api/studio/upload/${videoId}/thumbnail`,
      {
        method: "POST",
        body: JSON.stringify({
          mimeType: thumbnailFile.type,
          fileSizeBytes: thumbnailFile.size,
        }),
      },
    );

    if (
      !signed.success ||
      !signed.uploadUrl ||
      !signed.thumbnailStorageKey
    ) {
      throw new Error(signed.error || "Could not sign thumbnail upload.");
    }

    const putResponse = await fetch(signed.uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": signed.contentType || thumbnailFile.type,
      },
      body: thumbnailFile,
    });

    if (!putResponse.ok) {
      throw new Error(`Thumbnail upload failed: HTTP ${putResponse.status}`);
    }

    return { thumbnailStorageKey: signed.thumbnailStorageKey };
  } catch (err) {
    console.warn("[VEYRO] Non-blocking thumbnail upload failed:", err);
    return {
      warning:
        "Video uploaded, but thumbnail upload failed. Your video is ready without a thumbnail.",
    };
  }
}

export async function uploadVideoMultipart(
  file: File,
  draft: UploadDraft,
  onProgress: (progress: MultipartUploadProgress) => void,
  thumbnailFile?: File | null,
): Promise<MultipartUploadResult> {
  if (!draft.audience) {
    throw new Error("Please select an audience setting.");
  }

  let videoId: string | null = null;

  const totalBytes = file.size;
  const uploadedPartBytes = new Map<number, number>();

  const reportProgress = () => {
    const uploadedBytes = Math.min(
      totalBytes,
      Array.from(uploadedPartBytes.values()).reduce(
        (sum, value) => sum + value,
        0,
      ),
    );

    onProgress({
      uploadedBytes,
      totalBytes,
      percentage: Math.round((uploadedBytes / totalBytes) * 100),
    });
  };

  try {
    // 1. Create the Supabase video draft.
    const metadata: UploadMetadata = {
      title: draft.title.trim(),
      description: draft.description,
      category: draft.category,
      language: draft.language,
      audience: draft.audience,
      visibility: draft.visibility,
      tags: draft.tags,
    };

    const initialized = await apiRequest<InitializeResponse>(
      "/api/studio/upload/initialize",
      {
        method: "POST",
        body: JSON.stringify({
          ...metadata,
          originalFilename: file.name,
          mimeType: file.type,
          fileSizeBytes: file.size,
        }),
      },
    );

    if (!initialized.success || !initialized.video?.id) {
      throw new Error("Could not initialize video upload.");
    }

    videoId = initialized.video.id;

    // 1b. Upload optional thumbnail (non-blocking: failure never blocks video upload).
    const thumbnailUploadPromise = uploadOptionalThumbnail(
      videoId,
      thumbnailFile,
    );

    // 2. Create the B2 multipart upload session.
    const multipart = await apiRequest<MultipartResponse>(
      `/api/studio/upload/${videoId}/multipart`,
      { method: "POST" },
    );

    const partSize = multipart.partSize;

    if (
      !multipart.success ||
      !Number.isSafeInteger(partSize) ||
      partSize <= 0
    ) {
      throw new Error("Invalid multipart configuration from server.");
    }

    const totalParts = Math.ceil(file.size / partSize);

    if (totalParts !== multipart.totalParts || totalParts > 10000) {
      throw new Error("Multipart part count does not match the file.");
    }

    const completedParts: CompletedPart[] = [];

    // 3. Sign small batches to avoid keeping URLs unused for too long.
    for (
      let batchStart = 1;
      batchStart <= totalParts;
      batchStart += SIGN_URL_BATCH_SIZE
    ) {
      const batchEnd = Math.min(
        batchStart + SIGN_URL_BATCH_SIZE - 1,
        totalParts,
      );

      const partNumbers = Array.from(
        { length: batchEnd - batchStart + 1 },
        (_, index) => batchStart + index,
      );

      const signedResponse = await apiRequest<SignedPartsResponse>(
        `/api/studio/upload/${videoId}/parts`,
        {
          method: "POST",
          body: JSON.stringify({ partNumbers }),
        },
      );

      if (
        !signedResponse.success ||
        !Array.isArray(signedResponse.parts) ||
        signedResponse.parts.length !== partNumbers.length
      ) {
        throw new Error("Could not obtain all signed upload URLs.");
      }

      const signedByNumber = new Map(
        signedResponse.parts.map((part) => [part.partNumber, part.uploadUrl]),
      );

      if (partNumbers.some((number) => !signedByNumber.get(number))) {
        throw new Error("A signed upload URL is missing.");
      }

      // 4. Upload this batch with bounded concurrency (3) and exponential backoff retry.
      let nextIndex = 0;

      const worker = async () => {
        while (nextIndex < partNumbers.length) {
          const index = nextIndex++;
          const partNumber = partNumbers[index];

          const start = (partNumber - 1) * partSize;
          const end = Math.min(start + partSize, file.size);

          const chunk = file.slice(start, end);
          const uploadUrl = signedByNumber.get(partNumber);

          if (!uploadUrl) {
            throw new Error(`Missing URL for part ${partNumber}.`);
          }

          uploadedPartBytes.set(partNumber, 0);

          const etag = await uploadPartWithBackoff(
            uploadUrl,
            chunk,
            partNumber,
            (loaded) => {
              uploadedPartBytes.set(partNumber, Math.min(loaded, chunk.size));
              reportProgress();
            },
          );

          completedParts.push({
            PartNumber: partNumber,
            ETag: etag,
          });

          uploadedPartBytes.set(partNumber, chunk.size);
          reportProgress();
        }
      };

      await Promise.all(
        Array.from(
          {
            length: Math.min(UPLOAD_CONCURRENCY, partNumbers.length),
          },
          () => worker(),
        ),
      );
    }

    // 5. Sort ETags in part-number order.
    completedParts.sort((a, b) => a.PartNumber - b.PartNumber);

    if (completedParts.length !== totalParts) {
      throw new Error("Not all video parts were uploaded.");
    }

    const thumbnailOutcome = await thumbnailUploadPromise;

    // 6. Complete multipart upload and verify B2 object -> moves video to "ready".
    const completed = await apiRequest<CompleteResponse>(
      `/api/studio/upload/${videoId}/complete`,
      {
        method: "POST",
        body: JSON.stringify({
          parts: completedParts,
          ...(thumbnailOutcome.thumbnailStorageKey
            ? { thumbnailStorageKey: thumbnailOutcome.thumbnailStorageKey }
            : {}),
        }),
      },
    );

    if (!completed.success) {
      throw new Error(completed.error || "Could not complete B2 upload.");
    }

    return {
      videoId,
      status: "ready",
      visibility: completed.video?.visibility || draft.visibility,
      thumbnailWarning:
        thumbnailOutcome.warning ?? completed.thumbnailWarning,
    };
  } catch (error) {
    console.error("[VEYRO] Multipart upload failed:", error);

    // Keep the video ID available in the error for recovery.
    if (error instanceof Error && videoId) {
      throw new Error(`${error.message} (Video ID: ${videoId})`);
    }

    throw error;
  }
}
