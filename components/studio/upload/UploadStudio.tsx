"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Loader2,
  RotateCcw,
  UploadCloud,
  WifiOff,
  XCircle,
} from "lucide-react";
import {
  LAUNCH_CITY,
  getCreatorCategoryBySlug,
} from "@/config/hubli-dharwad";
import { captureVideoThumbnail } from "@/features/upload/thumbnail-capture";
import {
  probeVideoFileMetadata,
  validateShortEligibility,
  type ProbedVideoMetadata,
} from "@/features/upload/video-metadata";

import UploadStepper from "./UploadStepper";
import UploadFileStep from "./file/UploadFileStep";
import UploadDetailsStep from "./details/UploadDetailsStep";
import EarningsStep from "./earnings/EarningsStep";
import UploadVisibilityStep from "./visibility/UploadVisibilityStep";

import {
  formatFileSize,
  INITIAL_UPLOAD_DRAFT,
  UPLOAD_STEPS,
  type UploadDraft,
  type UploadMode,
  type UploadStep,
} from "./types";

import {
  uploadVideoMultipart,
  type MultipartUploadProgress,
  type UploadStage,
} from "@/lib/upload/multipart-upload";

function getResumeStorageKey(selectedFile: File): string {
  return `veyro:upload-resume:${selectedFile.name}:${selectedFile.size}:${selectedFile.lastModified}`;
}

function readSavedResume(
  selectedFile: File,
): { videoId: string; thumbnailStorageKey?: string } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(getResumeStorageKey(selectedFile));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      videoId?: unknown;
      thumbnailStorageKey?: unknown;
    };
    if (typeof parsed.videoId === "string" && parsed.videoId) {
      return {
        videoId: parsed.videoId,
        thumbnailStorageKey:
          typeof parsed.thumbnailStorageKey === "string"
            ? parsed.thumbnailStorageKey
            : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

function writeSavedResume(
  selectedFile: File,
  data: { videoId: string; thumbnailStorageKey?: string },
) {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(getResumeStorageKey(selectedFile), JSON.stringify(data));
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

function clearSavedResume(selectedFile: File | null) {
  if (!selectedFile || typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(getResumeStorageKey(selectedFile));
  } catch {
    // Ignore storage errors cleanly.
  }
}

interface UploadStudioProps {
  initialMode?: UploadMode;
  defaultRegion?: string | null;
  defaultArea?: string | null;
  defaultCategory?: string | null;
}

const EMPTY_PROBED_METADATA: ProbedVideoMetadata = {
  durationSeconds: null,
  width: null,
  height: null,
};

export default function UploadStudio({
  initialMode = "video",
  defaultRegion = null,
  defaultArea = null,
  defaultCategory = null,
}: UploadStudioProps) {
  const router = useRouter();
  const preferShort = initialMode === "short";
  const [creatorShowInShorts, setCreatorShowInShorts] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [probedMetadata, setProbedMetadata] = useState<ProbedVideoMetadata>(
    EMPTY_PROBED_METADATA,
  );
  const [probingMetadata, setProbingMetadata] = useState(false);

  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState("");
  const [thumbnailNotice, setThumbnailNotice] = useState("");
  const activeVideoFileRef = useRef<File | null>(null);
  const customThumbnailRef = useRef(false);

  const [step, setStep] = useState<UploadStep>("details");
  const [draft, setDraft] = useState<UploadDraft>(() => ({
    ...INITIAL_UPLOAD_DRAFT,
    region: defaultRegion ?? LAUNCH_CITY.slug,
    area: defaultArea ?? null,
    category:
      getCreatorCategoryBySlug(defaultCategory)?.label ??
      INITIAL_UPLOAD_DRAFT.category,
  }));
  const [error, setError] = useState("");

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadStage, setUploadStage] = useState<UploadStage>("initializing");
  const [hasFailedAttempt, setHasFailedAttempt] = useState(false);
  const [isAborting, setIsAborting] = useState(false);
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [activeThumbnailKey, setActiveThumbnailKey] = useState<string | null>(
    null,
  );
  const [uploadedVideoId, setUploadedVideoId] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const [uploadProgress, setUploadProgress] = useState<MultipartUploadProgress>(
    {
      uploadedBytes: 0,
      totalBytes: 0,
      percentage: 0,
    },
  );

  const currentIndex = UPLOAD_STEPS.findIndex((item) => item.id === step);

  // Release video preview URL.
  useEffect(() => {
    if (!previewUrl) return;

    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (!sentinel) return;
    try {
      await sentinel.release();
    } catch {
      // Ignore wake lock release errors.
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    try {
      if (wakeLockRef.current && !wakeLockRef.current.released) {
        return;
      }
      wakeLockRef.current = await navigator.wakeLock.request("screen");
    } catch {
      // Unsupported browser or low-battery restriction; continue upload normally.
    }
  }, []);

  // Re-acquire screen Wake Lock if creator switches back to this tab mid-upload.
  useEffect(() => {
    if (!isUploading) {
      void releaseWakeLock();
      return;
    }

    void requestWakeLock();

    function handleVisibilityChange() {
      if (document.visibilityState === "visible" && isUploading) {
        void requestWakeLock();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      void releaseWakeLock();
    };
  }, [isUploading, requestWakeLock, releaseWakeLock]);

  // Release thumbnail preview URL.
  useEffect(() => {
    if (!thumbnailPreview) return;

    return () => URL.revokeObjectURL(thumbnailPreview);
  }, [thumbnailPreview]);

  function handleFile(selectedFile: File) {
    const savedResume = readSavedResume(selectedFile);

    setError("");
    setThumbnailNotice("");
    setUploadedVideoId(null);
    setHasFailedAttempt(false);
    setActiveVideoId(savedResume?.videoId ?? null);
    setActiveThumbnailKey(savedResume?.thumbnailStorageKey ?? null);

    activeVideoFileRef.current = selectedFile;
    customThumbnailRef.current = false;
    setThumbnailFile(null);
    setThumbnailPreview("");

    setPreviewUrl(URL.createObjectURL(selectedFile));
    setFile(selectedFile);
    setProbedMetadata(EMPTY_PROBED_METADATA);
    setProbingMetadata(true);

    setUploadProgress({
      uploadedBytes: 0,
      totalBytes: 0,
      percentage: 0,
    });

    void probeVideoFileMetadata(selectedFile).then((meta) => {
      if (activeVideoFileRef.current !== selectedFile) {
        return;
      }

      setProbedMetadata(meta);
      setProbingMetadata(false);
    });

    void captureVideoThumbnail(selectedFile).then((captured) => {
      if (
        activeVideoFileRef.current !== selectedFile ||
        customThumbnailRef.current
      ) {
        return;
      }

      if (captured) {
        setThumbnailFile(captured);
        setThumbnailPreview(URL.createObjectURL(captured));
        return;
      }

      setThumbnailNotice(
        "Auto-thumbnail capture was unavailable for this video. You can select a custom image or upload without one.",
      );
    });
  }

  function handleThumbnailSelect(selectedFile: File) {
    customThumbnailRef.current = true;
    setThumbnailFile(selectedFile);
    setThumbnailPreview(URL.createObjectURL(selectedFile));
    setThumbnailNotice("");
    setError("");
  }

  function removeThumbnail() {
    customThumbnailRef.current = true;
    setThumbnailFile(null);
    setThumbnailPreview("");
  }

  function updateDraft<K extends keyof UploadDraft>(
    key: K,
    value: UploadDraft[K],
  ) {
    setDraft((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  function nextStep() {
    setError("");

    if (step === "details") {
      if (!file) {
        setError("Please select a video file first.");
        return;
      }

      if (probingMetadata) {
        setError("Checking video duration and dimensions. Please wait a second.");
        return;
      }

      if (!draft.title.trim()) {
        setError("Please enter a video title.");
        return;
      }

      if (!draft.audience) {
        setError("Please select an audience setting.");
        return;
      }
    }

    if (currentIndex < UPLOAD_STEPS.length - 1) {
      setStep(UPLOAD_STEPS[currentIndex + 1].id);
    }
  }

  function previousStep() {
    if (isUploading || uploadedVideoId) return;

    setError("");

    if (currentIndex > 0) {
      setStep(UPLOAD_STEPS[currentIndex - 1].id);
    }
  }

  function changeFile() {
    if (isUploading || isAborting) return;

    clearSavedResume(file);
    activeVideoFileRef.current = null;
    customThumbnailRef.current = false;

    setFile(null);
    setPreviewUrl("");
    setProbedMetadata(EMPTY_PROBED_METADATA);
    setProbingMetadata(false);
    setThumbnailNotice("");

    removeThumbnail();

    setUploadedVideoId(null);
    setActiveVideoId(null);
    setActiveThumbnailKey(null);
    setHasFailedAttempt(false);

    setUploadProgress({
      uploadedBytes: 0,
      totalBytes: 0,
      percentage: 0,
    });

    setStep("details");
    setError("");
  }

  async function cancelActiveUpload() {
    if (!activeVideoId || isAborting) return;

    setIsAborting(true);
    abortControllerRef.current?.abort();

    try {
      await fetch(`/api/studio/upload/${activeVideoId}/abort`, {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Best-effort abort; stale-draft cleanup handles orphaned sessions cleanly.
    } finally {
      clearSavedResume(file);
      setActiveVideoId(null);
      setActiveThumbnailKey(null);
      setHasFailedAttempt(false);
      setIsUploading(false);
      setIsAborting(false);
      setError("");
      setUploadProgress({
        uploadedBytes: 0,
        totalBytes: file?.size ?? 0,
        percentage: 0,
      });
    }
  }

  // Start or resume Backblaze B2 multipart upload.
  async function startUpload() {
    if (!file) {
      setError("Please select a video first.");
      return;
    }

    if (!draft.audience) {
      setError("Please select an audience setting.");
      return;
    }

    if (!draft.title.trim()) {
      setError("Please enter a video title.");
      return;
    }

    if (!activeVideoId && !draft.rightsConfirmed) {
      setError(
        "Please confirm that you own or have permission to upload this content.",
      );
      return;
    }

    if (isUploading || uploadedVideoId || isAborting) {
      return;
    }

    if (probingMetadata) {
      setError("Checking video duration and dimensions. Please wait a second.");
      return;
    }

    const shortEligibilityForUpload = validateShortEligibility({
      fileSizeBytes: file.size,
      mimeType: file.type,
      durationSeconds: probedMetadata.durationSeconds,
      width: probedMetadata.width,
      height: probedMetadata.height,
    });
    const showInShorts = Boolean(
      shortEligibilityForUpload.ok && creatorShowInShorts,
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setError("");
    setIsUploading(true);
    setHasFailedAttempt(false);
    setUploadStage("initializing");

    setUploadProgress((prev) => ({
      uploadedBytes: activeVideoId ? prev.uploadedBytes : 0,
      totalBytes: file.size,
      percentage: activeVideoId ? prev.percentage : 0,
    }));

    try {
      let currentVideoId = activeVideoId;
      let currentThumbKey = activeThumbnailKey;

      const result = await uploadVideoMultipart(
        file,
        draft,
        (progress) => {
          setUploadProgress(progress);
        },
        {
          showInShorts,
          durationSeconds: probedMetadata.durationSeconds,
          width: probedMetadata.width,
          height: probedMetadata.height,
          thumbnailFile,
          resumeVideoId: activeVideoId,
          resumeThumbnailStorageKey: activeThumbnailKey,
          signal: controller.signal,
          onStageChange: setUploadStage,
          onInitialized: (videoId) => {
            currentVideoId = videoId;
            setActiveVideoId(videoId);
            writeSavedResume(file, {
              videoId,
              thumbnailStorageKey: currentThumbKey ?? undefined,
            });
          },
          onThumbnailUploaded: (thumbnailStorageKey) => {
            currentThumbKey = thumbnailStorageKey;
            setActiveThumbnailKey(thumbnailStorageKey);
            if (currentVideoId) {
              writeSavedResume(file, {
                videoId: currentVideoId,
                thumbnailStorageKey,
              });
            }
          },
        },
      );

      clearSavedResume(file);
      setUploadedVideoId(result.videoId);
      setActiveVideoId(null);
      setError("");

      if (result.thumbnailWarning) {
        setThumbnailNotice(result.thumbnailWarning);
        return;
      }

      // Redirect to VEYRO homepage after successful upload
      router.replace("/");
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Network connection dropped while uploading. Tap Retry to resume.";

      // If server reports expired/incompatible session, clear resume state so next Retry starts fresh.
      if (/expired|older chunk size|no longer active|does not match/i.test(message)) {
        clearSavedResume(file);
        setActiveVideoId(null);
        setActiveThumbnailKey(null);
      }

      setHasFailedAttempt(true);
      setError(message);
    } finally {
      abortControllerRef.current = null;
      setIsUploading(false);
    }
  }

  const shortEligibility =
    file && !probingMetadata
      ? validateShortEligibility({
          fileSizeBytes: file.size,
          mimeType: file.type,
          durationSeconds: probedMetadata.durationSeconds,
          width: probedMetadata.width,
          height: probedMetadata.height,
        })
      : null;

  const probeMissingMetadata = Boolean(
    file &&
      !probingMetadata &&
      (probedMetadata.durationSeconds === null ||
        probedMetadata.width === null ||
        probedMetadata.height === null),
  );

  const toggleDisabled =
    isUploading ||
    Boolean(activeVideoId) ||
    Boolean(uploadedVideoId) ||
    probingMetadata ||
    (file !== null && !shortEligibility?.ok);

  const checkedShowInShorts =
    file && !probingMetadata
      ? Boolean(shortEligibility?.ok && creatorShowInShorts)
      : creatorShowInShorts;

  return (
    <main className="min-h-full w-full min-w-0 bg-[#0B0F19] px-4 py-6 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Page heading */}
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-sm font-medium tracking-wider text-[#FF4757]">
              VEYRO CREATOR WORKSPACE
            </p>

            <h1 className="text-2xl font-bold sm:text-3xl">
              {preferShort ? "Create a Short" : "Upload video"}
            </h1>

            <p className="mt-2 text-sm text-gray-400">
              {preferShort
                ? "Vertical or square H.264 MP4 up to 60 seconds and 50 MB."
                : "Share your creativity with the VEYRO community."}
            </p>
          </div>
        </div>

        <UploadStepper currentStep={step} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Main workflow */}
          <section className="min-w-0 rounded-2xl border border-white/10 bg-[#101521] p-5 sm:p-7">
            {/* Details step */}
            {step === "details" && (
              <div className="space-y-8">
                <UploadFileStep
                  preferShort={preferShort}
                  file={file}
                  previewUrl={previewUrl}
                  onFileSelect={handleFile}
                  onRemoveFile={changeFile}
                />

                {/* Automatic Shorts classification with creator opt-out */}
                <div className="rounded-xl border border-white/10 bg-[#0B0F19] p-4">
                  <label
                    className={`flex items-start gap-3 ${
                      toggleDisabled ? "cursor-not-allowed" : "cursor-pointer"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checkedShowInShorts}
                      disabled={toggleDisabled}
                      onChange={(event) =>
                        setCreatorShowInShorts(event.target.checked)
                      }
                      aria-label="Show in Shorts"
                      className="mt-1 h-4 w-4 rounded border-slate-600 bg-veyro-bg text-veyro-coral accent-veyro-coral focus:ring-veyro-coral disabled:opacity-50"
                    />
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="block font-semibold text-white">
                        Show in Shorts
                      </span>
                      <span className="mt-1 block text-xs leading-5 text-veyro-muted">
                        {!file
                          ? "Qualifying vertical/square H.264 MP4 clips (≤ 60s, ≤ 50 MB) appear in the Shorts feed automatically unless turned off."
                          : probingMetadata
                            ? "Checking video duration and dimensions..."
                            : shortEligibility?.ok
                              ? creatorShowInShorts
                                ? `Qualifies as a Short (${probedMetadata.durationSeconds}s, ${probedMetadata.width}×${probedMetadata.height}). Uncheck to publish only as a regular video.`
                                : "Opted out — this clip will publish as a regular video instead of appearing in Shorts."
                              : probeMissingMetadata
                                ? "Could not read duration or dimensions in your browser (for example, an HEVC/H.265 video). It will upload as a regular video with unknown duration/dimensions."
                                : `${shortEligibility?.message ?? "Does not meet Shorts rules."} It will upload as a regular video.`}
                      </span>
                    </span>
                  </label>
                </div>

                <div className="border-t border-white/10 pt-7">
                  <UploadDetailsStep
                    draft={draft}
                    updateDraft={updateDraft}
                    thumbnailPreview={thumbnailPreview}
                    onThumbnailSelect={handleThumbnailSelect}
                    onThumbnailRemove={removeThumbnail}
                  />

                  {thumbnailNotice && (
                    <p
                      role="status"
                      className="mt-3 rounded-lg border border-veyro-gold/30 bg-veyro-gold/10 px-3 py-2 text-xs text-veyro-gold"
                    >
                      {thumbnailNotice}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Earnings step */}
            {step === "earnings" && (
              <EarningsStep
                value={draft.earnings}
                onChange={(value) => updateDraft("earnings", value)}
              />
            )}

            {/* Visibility step */}
            {step === "visibility" && (
              <>
                <UploadVisibilityStep
                  value={draft.visibility}
                  onChange={(value) => updateDraft("visibility", value)}
                  rightsConfirmed={draft.rightsConfirmed}
                  onRightsConfirmedChange={(confirmed) =>
                    updateDraft("rightsConfirmed", confirmed)
                  }
                />

                {/* Upload panel */}
                <div className="mt-8 rounded-xl border border-white/10 bg-[#0B0F19] p-5">
                  {/* Successful upload */}
                  {uploadedVideoId ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-3 text-green-400">
                        <CheckCircle2 size={25} />

                        <h3 className="font-semibold">
                          Video uploaded successfully!
                        </h3>
                      </div>

                      <p className="text-sm text-gray-400">
                        Your original video has been verified and is ready to watch.
                      </p>

                      <div className="rounded-lg bg-white/5 p-3">
                        <p className="text-xs text-gray-500">Video ID</p>

                        <p className="mt-1 break-all text-sm text-gray-300">
                          {uploadedVideoId}
                        </p>
                      </div>

                      <p className="text-xs text-green-400">
                        Current status: Ready
                      </p>

                      {thumbnailNotice && (
                        <p
                          role="status"
                          className="rounded-lg border border-veyro-gold/30 bg-veyro-gold/10 px-3 py-2 text-xs text-veyro-gold"
                        >
                          {thumbnailNotice}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => router.replace("/")}
                        className="rounded-control bg-gradient-to-r from-veyro-coral to-veyro-gold px-5 py-2.5 text-xs font-bold text-white transition hover:brightness-110"
                      >
                        Go to home feed
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {/* Upload heading */}
                      <div>
                        <div className="flex items-center gap-2">
                          <UploadCloud size={22} className="text-[#FF4757]" />

                          <h3 className="font-semibold">Ready to upload</h3>
                        </div>

                        <p className="mt-2 text-sm text-gray-400">
                          Your video will be transferred directly to VEYRO
                          storage.
                        </p>
                      </div>

                      {/* Real upload progress */}
                      {isUploading && (
                        <div className="space-y-3">
                          {uploadStage === "paused_offline" && (
                            <div
                              role="status"
                              className="flex items-center gap-2 rounded-lg border border-veyro-gold/30 bg-veyro-gold/10 p-3 text-xs text-veyro-gold"
                            >
                              <WifiOff size={16} className="shrink-0" />
                              <span>
                                No internet connection. Upload paused at{" "}
                                {uploadProgress.percentage}% — it will resume
                                automatically when you&apos;re back online.
                              </span>
                            </div>
                          )}

                          <div className="flex justify-between text-sm">
                            <span className="text-gray-400">
                              {uploadStage === "paused_offline"
                                ? "Waiting for internet connection..."
                                : uploadStage === "finalizing"
                                  ? "Verifying and publishing video..."
                                  : uploadProgress.uploadedBytes === 0
                                    ? "Preparing secure upload..."
                                    : "Uploading video chunks..."}
                            </span>

                            <span className="font-semibold text-[#FFA502]">
                              {uploadProgress.percentage}%
                            </span>
                          </div>

                          <div className="h-2 overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#FF4757] to-[#FFA502] transition-[width] duration-200"
                              style={{
                                width: `${uploadProgress.percentage}%`,
                              }}
                            />
                          </div>

                          <p className="text-xs text-gray-500">
                            {formatFileSize(uploadProgress.uploadedBytes)}
                            {" / "}
                            {formatFileSize(uploadProgress.totalBytes)}
                          </p>

                          <p className="text-xs text-gray-500">
                            Keep this screen open until the upload completes.
                          </p>
                        </div>
                      )}

                      {/* Upload error */}
                      {error && (
                        <div
                          role="alert"
                          className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
                        >
                          {error}

                          {activeVideoId && (
                            <p className="mt-2 text-xs text-red-200/80">
                              Uploaded chunks are saved. Tap Retry to resume
                              from where your connection stopped.
                            </p>
                          )}
                        </div>
                      )}

                      {/* Upload / Retry / Cancel controls */}
                      <div className="flex flex-col gap-3 sm:flex-row">
                        <button
                          type="button"
                          onClick={startUpload}
                          disabled={
                            !file ||
                            isUploading ||
                            isAborting ||
                            !draft.audience ||
                            (!activeVideoId && !draft.rightsConfirmed)
                          }
                          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4757] to-[#FFA502] px-6 py-3 font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {isUploading ? (
                            <>
                              <Loader2 size={18} className="animate-spin" />
                              {uploadStage === "paused_offline"
                                ? "Paused (offline)..."
                                : "Uploading video..."}
                            </>
                          ) : hasFailedAttempt || activeVideoId ? (
                            <>
                              <RotateCcw size={18} />
                              {activeVideoId
                                ? `Retry & resume (${uploadProgress.percentage}%)`
                                : "Retry upload"}
                            </>
                          ) : (
                            <>
                              <UploadCloud size={18} />
                              Upload to VEYRO
                            </>
                          )}
                        </button>

                        {activeVideoId && (
                          <button
                            type="button"
                            onClick={cancelActiveUpload}
                            disabled={isAborting}
                            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/5 disabled:opacity-40"
                          >
                            <XCircle size={16} />
                            {isAborting ? "Cancelling..." : "Cancel upload"}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* General error */}
            {error && step !== "visibility" && (
              <div
                role="alert"
                className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            {/* Navigation */}
            {!uploadedVideoId && (
              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                <button
                  type="button"
                  onClick={previousStep}
                  disabled={currentIndex === 0 || isUploading}
                  className="rounded-xl border border-white/10 px-5 py-2.5 text-sm text-gray-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  Back
                </button>

                {currentIndex < UPLOAD_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={nextStep}
                    disabled={isUploading}
                    className="rounded-xl bg-gradient-to-r from-[#FF4757] to-[#FFA502] px-6 py-2.5 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-40"
                  >
                    Continue
                  </button>
                ) : (
                  <span className="text-xs text-gray-500">
                    Review your settings before uploading.
                  </span>
                )}
              </div>
            )}
          </section>

          {/* Video preview panel */}
          <aside className="h-fit rounded-2xl border border-white/10 bg-[#101521] p-5">
            <h2 className="font-semibold">Video preview</h2>

            {file && previewUrl ? (
              <div className="mt-5">
                <video
                  src={previewUrl}
                  controls
                  playsInline
                  className="aspect-video w-full rounded-xl bg-black object-contain"
                />

                <p className="mt-4 break-all text-sm font-medium">
                  {file.name}
                </p>

                <p className="mt-1 text-xs text-gray-500">
                  {formatFileSize(file.size)}
                </p>

                <button
                  type="button"
                  onClick={changeFile}
                  disabled={isUploading || Boolean(uploadedVideoId)}
                  className="mt-3 text-xs font-medium text-[#FF4757] hover:text-[#FFA502] disabled:opacity-40"
                >
                  Change video
                </button>
              </div>
            ) : (
              <div className="mt-5 flex aspect-video flex-col items-center justify-center rounded-xl border border-dashed border-white/10 bg-[#0B0F19] p-4 text-center">
                <span className="text-3xl text-gray-600">▶</span>

                <p className="mt-3 text-xs text-gray-500">
                  Your selected video preview will appear here.
                </p>
              </div>
            )}

            {thumbnailPreview && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-medium text-gray-400">
                  CUSTOM THUMBNAIL
                </p>

                <Image
                  src={thumbnailPreview}
                  alt="Selected video thumbnail"
                  width={640}
                  height={360}
                  unoptimized
                  className="aspect-video w-full rounded-xl border border-white/10 object-cover"
                />
              </div>
            )}

            <div className="mt-6 border-t border-white/10 pt-5">
              <h3 className="text-sm font-semibold">
                {preferShort ? "Shorts & upload guidelines" : "Upload guidelines"}
              </h3>

              <ul className="mt-3 space-y-2.5 text-xs leading-5 text-gray-400">
                <li>• Maximum video size: 100 MB (Shorts: up to 50 MB)</li>
                <li>• Shorts qualification: vertical (9:16) or square (1:1), 1–60 seconds</li>
                <li>
                  • Format: H.264 MP4, up to 720p (some phones record HEVC/H.265, which many browsers cannot decode)
                </li>
                <li>
                  • How to export Shorts: set camera to H.264 / &ldquo;Most Compatible&rdquo; or export in CapCut/InShot as MP4 (H.264, 720p, under 50 MB)
                </li>
                <li>• Creator storage cap: 2 GB total across videos &amp; Shorts</li>
                <li>• Upload content you have rights to use</li>
              </ul>
            </div>
          </aside>
        </div>

        <div className="mt-8 rounded-card border border-slate-800 bg-veyro-studio px-4 py-3 text-center text-xs leading-5 text-veyro-muted">
          By uploading a video or Short, you confirm that you own the content or hold all
          necessary rights and licenses to publish it, and agree to our{" "}
          <Link
            href="/copyright"
            className="font-medium text-veyro-coral underline-offset-4 hover:underline"
          >
            Copyright Policy
          </Link>{" "}
          and{" "}
          <Link
            href="/terms"
            className="font-medium text-veyro-coral underline-offset-4 hover:underline"
          >
            Terms of Service
          </Link>
          .
        </div>
      </div>
    </main>
  );
}
