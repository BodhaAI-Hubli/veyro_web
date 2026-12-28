import type { UploadDraft } from "@/components/studio/upload/types";

export const SIGN_URL_BATCH_SIZE = 6;
export const DEFAULT_UPLOAD_CONCURRENCY = 2;
export const MOBILE_UPLOAD_CONCURRENCY = 1;
export const MAX_PART_RETRIES = 7; // 8 total attempts per part
export const MAX_BACKOFF_MS = 30_000;
export const PART_STALL_TIMEOUT_MS = 60_000;
export const PART_MAX_TIMEOUT_MS = 5 * 60 * 1000;

export type UploadStage =
  | "initializing"
  | "uploading"
  | "paused_offline"
  | "finalizing";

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

export interface MultipartUploadOptions {
  showInShorts?: boolean;
  durationSeconds?: number | null;
  width?: number | null;
  height?: number | null;
  thumbnailFile?: File | null;
  resumeVideoId?: string | null;
  resumeThumbnailStorageKey?: string | null;
  onInitialized?: (videoId: string) => void;
  onThumbnailUploaded?: (thumbnailStorageKey: string) => void;
  onStageChange?: (stage: UploadStage) => void;
  signal?: AbortSignal;
}

interface UploadMetadata {
  title: string;
  description: string;
  category: string;
  language: string;
  audience: string;
  visibility: string;
  tags: string[];
  region: string | null;
  area: string | null;
  rightsConfirmed: boolean;
}

interface SignedPart {
  partNumber: number;
  uploadUrl: string;
}

export interface CompletedPart {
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
  resumed?: boolean;
  uploadedParts?: CompletedPart[];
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

export class PartUploadError extends Error {
  readonly status?: number;
  readonly retryable: boolean;
  readonly needsResign: boolean;
  readonly code:
    | "network"
    | "timeout"
    | "aborted"
    | "http"
    | "etag"
    | "offline";

  constructor(
    message: string,
    options: {
      status?: number;
      retryable: boolean;
      needsResign?: boolean;
      code: "network" | "timeout" | "aborted" | "http" | "etag" | "offline";
    },
  ) {
    super(message);
    this.name = "PartUploadError";
    this.status = options.status;
    this.retryable = options.retryable;
    this.needsResign = Boolean(options.needsResign);
    this.code = options.code;
  }
}

export class ApiRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

/** Compute exponential backoff delay (1s..30s) with equal jitter. */
export function computeRetryDelayMs(
  attempt: number,
  randomFn: () => number = Math.random,
): number {
  const safeAttempt = Math.max(1, attempt);
  const base = Math.min(1000 * Math.pow(2, safeAttempt - 1), MAX_BACKOFF_MS);
  const clampedRandom = Math.min(1, Math.max(0, randomFn()));
  return Math.round(base * (0.5 + clampedRandom * 0.5));
}

/**
 * Given totalParts and parts already confirmed in B2, return deduplicated
 * completed parts plus the remaining part numbers that still need uploading.
 */
export function computeMissingPartNumbers(
  totalParts: number,
  uploadedParts: readonly { PartNumber: number; ETag: string }[],
): { existingParts: CompletedPart[]; missingPartNumbers: number[] } {
  const byNumber = new Map<number, string>();

  for (const part of uploadedParts) {
    if (
      Number.isInteger(part.PartNumber) &&
      part.PartNumber >= 1 &&
      part.PartNumber <= totalParts &&
      typeof part.ETag === "string" &&
      part.ETag.trim().length > 0
    ) {
      byNumber.set(part.PartNumber, part.ETag.trim());
    }
  }

  const existingParts: CompletedPart[] = [];
  const missingPartNumbers: number[] = [];

  for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
    const etag = byNumber.get(partNumber);
    if (etag) {
      existingParts.push({ PartNumber: partNumber, ETag: etag });
    } else {
      missingPartNumbers.push(partNumber);
    }
  }

  return { existingParts, missingPartNumbers };
}

/** Pick gentler upload concurrency (1 on mobile/slow networks, 2 otherwise). */
export function getAdaptiveUploadConcurrency(
  nav?: {
    connection?: { saveData?: boolean; effectiveType?: string };
  },
  isSmallOrCoarseDevice?: boolean,
): number {
  const connection = nav?.connection;

  if (connection?.saveData) {
    return MOBILE_UPLOAD_CONCURRENCY;
  }

  const effectiveType = (connection?.effectiveType ?? "").toLowerCase();
  if (
    effectiveType === "slow-2g" ||
    effectiveType === "2g" ||
    effectiveType === "3g"
  ) {
    return MOBILE_UPLOAD_CONCURRENCY;
  }

  if (isSmallOrCoarseDevice) {
    return MOBILE_UPLOAD_CONCURRENCY;
  }

  return DEFAULT_UPLOAD_CONCURRENCY;
}

function detectClientConcurrency(): number {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return DEFAULT_UPLOAD_CONCURRENCY;
  }

  const navWithConnection = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };

  const isSmallOrCoarse =
    window.innerWidth < 768 ||
    Boolean(window.matchMedia?.("(pointer: coarse)").matches);

  return getAdaptiveUploadConcurrency(navWithConnection, isSmallOrCoarse);
}

export function isRetryablePartError(error: unknown): boolean {
  if (error instanceof PartUploadError) {
    return error.retryable;
  }

  if (error instanceof ApiRequestError) {
    return (
      error.status === 408 ||
      error.status === 429 ||
      error.status >= 500
    );
  }

  return true;
}

/** Convert low-level network/XHR errors into clear creator-facing messages. */
export function formatUploadErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 401) {
      return "Your session expired. Sign in again and tap Retry to resume your upload.";
    }
    if (error.status === 403 || error.status === 409 || error.status === 400) {
      return error.message;
    }
    return "Could not reach VEYRO servers right now. Your progress is saved — tap Retry to resume.";
  }

  if (error instanceof PartUploadError) {
    switch (error.code) {
      case "offline":
      case "network":
        return "Network connection dropped while uploading. Your progress is saved — tap Retry to resume.";
      case "timeout":
        return "Upload stalled on a slow connection. Your progress is saved — tap Retry to resume.";
      case "etag":
        return "Storage verification failed for a chunk. Tap Retry to resume.";
      case "aborted":
        return "Upload was paused or cancelled.";
      case "http":
        if (error.status === 403) {
          return "Upload authorization expired during a long pause. Tap Retry to continue.";
        }
        return "Storage service was temporarily busy. Tap Retry to resume from your last uploaded chunk.";
    }
  }

  if (error instanceof Error) {
    if (error.name === "AbortError" || /aborted|cancelled/i.test(error.message)) {
      return "Upload was cancelled.";
    }
    if (
      /network|failed to fetch|offline|timed out|part \d+/i.test(error.message)
    ) {
      return "Network connection dropped while uploading. Your progress is saved — tap Retry to resume.";
    }
    return error.message;
  }

  return "Upload interrupted. Check your connection and tap Retry to resume.";
}

function defaultIsOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}

function defaultAddOnlineListener(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("online", callback);
  return () => window.removeEventListener("online", callback);
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Upload aborted", "AbortError"));
      return;
    }

    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);

    function onAbort() {
      clearTimeout(timer);
      reject(new DOMException("Upload aborted", "AbortError"));
    }

    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function waitUntilOnline(options?: {
  isOnline?: () => boolean;
  addOnlineListener?: (callback: () => void) => () => void;
  signal?: AbortSignal;
  stabilizationMs?: number;
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
}): Promise<void> {
  const isOnline = options?.isOnline ?? defaultIsOnline;
  const addListener = options?.addOnlineListener ?? defaultAddOnlineListener;
  const sleep = options?.sleep ?? defaultSleep;
  const stabilizationMs = options?.stabilizationMs ?? 1200;

  if (options?.signal?.aborted) {
    throw new DOMException("Upload aborted", "AbortError");
  }

  if (isOnline()) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    let cleanup = () => {};

    const onOnline = () => {
      cleanup();
      resolve();
    };

    const onAbort = () => {
      cleanup();
      reject(new DOMException("Upload aborted", "AbortError"));
    };

    const removeOnline = addListener(onOnline);
    options?.signal?.addEventListener("abort", onAbort, { once: true });

    cleanup = () => {
      removeOnline();
      options?.signal?.removeEventListener("abort", onAbort);
    };
  });

  if (stabilizationMs > 0) {
    await sleep(stabilizationMs, options?.signal);
  }
}

export async function retryWithBackoff<T>(
  task: (attempt: number) => Promise<T>,
  options?: {
    maxRetries?: number;
    isRetryable?: (error: unknown) => boolean;
    isOnline?: () => boolean;
    waitOffline?: () => Promise<void>;
    onPauseOffline?: () => void;
    onResumeOnline?: () => void;
    sleep?: (ms: number, signal?: AbortSignal) => Promise<void>;
    randomFn?: () => number;
    signal?: AbortSignal;
  },
): Promise<T> {
  const maxRetries = options?.maxRetries ?? MAX_PART_RETRIES;
  const isRetryable = options?.isRetryable ?? isRetryablePartError;
  const isOnline = options?.isOnline ?? defaultIsOnline;
  const sleep = options?.sleep ?? defaultSleep;
  const waitOffline =
    options?.waitOffline ??
    (() => waitUntilOnline({ isOnline, signal: options?.signal, sleep }));

  let retryCount = 0;

  while (true) {
    if (options?.signal?.aborted) {
      throw new DOMException("Upload aborted", "AbortError");
    }

    if (!isOnline()) {
      options?.onPauseOffline?.();
      await waitOffline();
      options?.onResumeOnline?.();
      continue;
    }

    try {
      return await task(retryCount);
    } catch (error) {
      if (options?.signal?.aborted) {
        throw error;
      }

      if (
        !isOnline() ||
        (error instanceof PartUploadError && error.code === "offline")
      ) {
        options?.onPauseOffline?.();
        await waitOffline();
        options?.onResumeOnline?.();
        continue;
      }

      if (!isRetryable(error) || retryCount >= maxRetries) {
        throw error;
      }

      retryCount++;
      const delayMs = computeRetryDelayMs(retryCount, options?.randomFn);
      await sleep(delayMs, options?.signal);
    }
  }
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
    throw new ApiRequestError(
      result?.error ||
        result?.message ||
        `Request failed with status ${response.status}`,
      response.status,
    );
  }

  return result as T;
}

function uploadPart(
  url: string,
  chunk: Blob,
  onProgress: (loaded: number) => void,
  signal?: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    let lastLoaded = 0;
    let stallTimer: ReturnType<typeof setTimeout> | null = null;
    let offlineAborted = false;

    const cleanup = () => {
      if (stallTimer) clearTimeout(stallTimer);
      signal?.removeEventListener("abort", onUserAbort);
      if (typeof window !== "undefined") {
        window.removeEventListener("offline", onDeviceOffline);
      }
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    };

    const resetStallTimer = () => {
      if (stallTimer) clearTimeout(stallTimer);
      stallTimer = setTimeout(() => {
        try {
          xhr.abort();
        } catch {
          // ignore
        }
        fail(
          new PartUploadError("Video part stalled with no progress.", {
            retryable: true,
            code: "timeout",
          }),
        );
      }, PART_STALL_TIMEOUT_MS);
    };

    const onUserAbort = () => {
      try {
        xhr.abort();
      } catch {
        // ignore
      }
      fail(
        new PartUploadError("Video part upload was aborted.", {
          retryable: false,
          code: "aborted",
        }),
      );
    };

    const onDeviceOffline = () => {
      offlineAborted = true;
      try {
        xhr.abort();
      } catch {
        // ignore
      }
      fail(
        new PartUploadError("Device went offline during upload.", {
          retryable: true,
          code: "offline",
        }),
      );
    };

    if (signal?.aborted) {
      fail(
        new PartUploadError("Video part upload was aborted.", {
          retryable: false,
          code: "aborted",
        }),
      );
      return;
    }

    signal?.addEventListener("abort", onUserAbort, { once: true });
    if (typeof window !== "undefined") {
      window.addEventListener("offline", onDeviceOffline, { once: true });
    }

    xhr.open("PUT", url);
    resetStallTimer();

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.loaded > lastLoaded) {
        lastLoaded = event.loaded;
        resetStallTimer();
        onProgress(event.loaded);
      }
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        const isExpired = xhr.status === 403;
        const isTransient =
          isExpired ||
          xhr.status === 408 ||
          xhr.status === 429 ||
          xhr.status >= 500;
        fail(
          new PartUploadError(`B2 part upload failed: HTTP ${xhr.status}`, {
            status: xhr.status,
            retryable: isTransient,
            needsResign: isExpired,
            code: "http",
          }),
        );
        return;
      }

      const etag = xhr.getResponseHeader("ETag");

      if (!etag) {
        fail(
          new PartUploadError(
            "ETag missing from B2 response. Check bucket CORS exposeHeaders.",
            { retryable: false, code: "etag" },
          ),
        );
        return;
      }

      if (settled) return;
      settled = true;
      cleanup();
      onProgress(chunk.size);
      resolve(etag);
    };

    xhr.onerror = () => {
      fail(
        new PartUploadError("Network error while uploading a video part.", {
          retryable: true,
          code: defaultIsOnline() ? "network" : "offline",
        }),
      );
    };

    xhr.onabort = () => {
      if (offlineAborted || !defaultIsOnline()) {
        fail(
          new PartUploadError("Device went offline during upload.", {
            retryable: true,
            code: "offline",
          }),
        );
        return;
      }
      fail(
        new PartUploadError("Video part upload was aborted.", {
          retryable: false,
          code: "aborted",
        }),
      );
    };

    xhr.ontimeout = () => {
      fail(
        new PartUploadError("Video part upload timed out.", {
          retryable: true,
          code: "timeout",
        }),
      );
    };

    xhr.timeout = PART_MAX_TIMEOUT_MS;
    xhr.send(chunk);
  });
}

async function uploadOptionalThumbnail(
  videoId: string,
  thumbnailFile: File | null | undefined,
  existingStorageKey?: string | null,
): Promise<{ thumbnailStorageKey?: string; warning?: string }> {
  if (existingStorageKey?.trim()) {
    return { thumbnailStorageKey: existingStorageKey.trim() };
  }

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
  optionsOrThumbnail?: File | MultipartUploadOptions | null,
): Promise<MultipartUploadResult> {
  if (!draft.audience) {
    throw new Error("Please select an audience setting.");
  }

  const options: MultipartUploadOptions =
    optionsOrThumbnail instanceof File
      ? { thumbnailFile: optionsOrThumbnail }
      : (optionsOrThumbnail ?? {});

  let videoId = options.resumeVideoId?.trim() || null;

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
      percentage:
        totalBytes > 0 ? Math.round((uploadedBytes / totalBytes) * 100) : 0,
    });
  };

  try {
    options.onStageChange?.("initializing");

    // 1. Create the Supabase video draft (skip when resuming an existing draft).
    if (!videoId) {
      const metadata: UploadMetadata = {
        title: draft.title.trim(),
        description: draft.description,
        category: draft.category,
        language: draft.language,
        audience: draft.audience,
        visibility: draft.visibility,
        tags: draft.tags,
        region: draft.region ?? null,
        area: draft.area ?? null,
        rightsConfirmed: draft.rightsConfirmed === true,
      };

      const initialized = await retryWithBackoff(
        () =>
          apiRequest<InitializeResponse>("/api/studio/upload/initialize", {
            method: "POST",
            signal: options.signal,
            body: JSON.stringify({
              ...metadata,
              originalFilename: file.name,
              mimeType: file.type,
              fileSizeBytes: file.size,
              showInShorts: options.showInShorts === true,
              durationSeconds: options.durationSeconds ?? null,
              width: options.width ?? null,
              height: options.height ?? null,
            }),
          }),
        {
          maxRetries: 3,
          signal: options.signal,
          onPauseOffline: () => options.onStageChange?.("paused_offline"),
          onResumeOnline: () => options.onStageChange?.("initializing"),
        },
      );

      if (!initialized.success || !initialized.video?.id) {
        throw new Error("Could not initialize video upload.");
      }

      videoId = initialized.video.id;
      options.onInitialized?.(videoId);
    }

    // 1b. Upload optional thumbnail (non-blocking: failure never blocks video upload or resume).
    const thumbnailUploadPromise = uploadOptionalThumbnail(
      videoId,
      options.thumbnailFile,
      options.resumeThumbnailStorageKey,
    ).then((outcome) => {
      if (outcome.thumbnailStorageKey) {
        options.onThumbnailUploaded?.(outcome.thumbnailStorageKey);
      }
      return outcome;
    });

    // 2. Initialize or resume the B2 multipart upload session (verifies ownership & file match).
    const multipart = await retryWithBackoff(
      () =>
        apiRequest<MultipartResponse>(
          `/api/studio/upload/${videoId}/multipart`,
          {
            method: "POST",
            signal: options.signal,
            body: JSON.stringify({
              originalFilename: file.name,
              fileSizeBytes: file.size,
              mimeType: file.type,
            }),
          },
        ),
      {
        maxRetries: 3,
        signal: options.signal,
        onPauseOffline: () => options.onStageChange?.("paused_offline"),
        onResumeOnline: () => options.onStageChange?.("initializing"),
      },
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

    // 3. Account for parts already uploaded to B2 so resumes skip them cleanly.
    const { existingParts, missingPartNumbers } = computeMissingPartNumbers(
      totalParts,
      multipart.uploadedParts ?? [],
    );

    const completedParts: CompletedPart[] = [...existingParts];

    for (const part of existingParts) {
      const start = (part.PartNumber - 1) * partSize;
      const end = Math.min(start + partSize, file.size);
      uploadedPartBytes.set(part.PartNumber, end - start);
    }
    reportProgress();

    const concurrency = detectClientConcurrency();
    options.onStageChange?.("uploading");

    // 4. Sign and upload only the missing parts in small batches.
    for (
      let batchStart = 0;
      batchStart < missingPartNumbers.length;
      batchStart += SIGN_URL_BATCH_SIZE
    ) {
      const batchPartNumbers = missingPartNumbers.slice(
        batchStart,
        batchStart + SIGN_URL_BATCH_SIZE,
      );

      const signedResponse = await retryWithBackoff(
        () =>
          apiRequest<SignedPartsResponse>(
            `/api/studio/upload/${videoId}/parts`,
            {
              method: "POST",
              signal: options.signal,
              body: JSON.stringify({ partNumbers: batchPartNumbers }),
            },
          ),
        {
          maxRetries: 4,
          signal: options.signal,
          onPauseOffline: () => options.onStageChange?.("paused_offline"),
          onResumeOnline: () => options.onStageChange?.("uploading"),
        },
      );

      if (
        !signedResponse.success ||
        !Array.isArray(signedResponse.parts) ||
        signedResponse.parts.length !== batchPartNumbers.length
      ) {
        throw new Error("Could not obtain all signed upload URLs.");
      }

      const signedByNumber = new Map(
        signedResponse.parts.map((part) => [part.partNumber, part.uploadUrl]),
      );

      if (batchPartNumbers.some((number) => !signedByNumber.get(number))) {
        throw new Error("A signed upload URL is missing.");
      }

      let nextIndex = 0;

      const worker = async () => {
        while (nextIndex < batchPartNumbers.length) {
          const index = nextIndex++;
          const partNumber = batchPartNumbers[index];

          const start = (partNumber - 1) * partSize;
          const end = Math.min(start + partSize, file.size);
          const chunk = file.slice(start, end);

          uploadedPartBytes.set(partNumber, 0);

          const etag = await retryWithBackoff(
            async () => {
              let uploadUrl = signedByNumber.get(partNumber);
              if (!uploadUrl) {
                const refreshed = await apiRequest<SignedPartsResponse>(
                  `/api/studio/upload/${videoId}/parts`,
                  {
                    method: "POST",
                    signal: options.signal,
                    body: JSON.stringify({ partNumbers: [partNumber] }),
                  },
                );
                uploadUrl = refreshed.parts?.[0]?.uploadUrl;
                if (!uploadUrl) {
                  throw new Error(`Missing URL for part ${partNumber}.`);
                }
                signedByNumber.set(partNumber, uploadUrl);
              }

              try {
                return await uploadPart(
                  uploadUrl,
                  chunk,
                  (loaded) => {
                    uploadedPartBytes.set(
                      partNumber,
                      Math.min(loaded, chunk.size),
                    );
                    reportProgress();
                  },
                  options.signal,
                );
              } catch (err) {
                if (err instanceof PartUploadError && err.needsResign) {
                  signedByNumber.delete(partNumber);
                }
                throw err;
              }
            },
            {
              maxRetries: MAX_PART_RETRIES,
              signal: options.signal,
              onPauseOffline: () => options.onStageChange?.("paused_offline"),
              onResumeOnline: () => options.onStageChange?.("uploading"),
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
            length: Math.min(concurrency, batchPartNumbers.length),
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

    options.onStageChange?.("finalizing");
    const thumbnailOutcome = await thumbnailUploadPromise;

    // 6. Complete multipart upload and verify B2 object -> moves video to "ready".
    const completed = await retryWithBackoff(
      () =>
        apiRequest<CompleteResponse>(
          `/api/studio/upload/${videoId}/complete`,
          {
            method: "POST",
            signal: options.signal,
            body: JSON.stringify({
              parts: completedParts,
              ...(thumbnailOutcome.thumbnailStorageKey
                ? { thumbnailStorageKey: thumbnailOutcome.thumbnailStorageKey }
                : {}),
            }),
          },
        ),
      {
        maxRetries: 3,
        signal: options.signal,
        onPauseOffline: () => options.onStageChange?.("paused_offline"),
        onResumeOnline: () => options.onStageChange?.("finalizing"),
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
    console.warn("[VEYRO] Multipart upload interrupted:", error);
    throw new Error(formatUploadErrorMessage(error));
  }
}
