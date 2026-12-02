"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, UploadCloud } from "lucide-react";
import { captureVideoThumbnail } from "@/features/upload/thumbnail-capture";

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
  type UploadStep,
} from "./types";

import {
  uploadVideoMultipart,
  type MultipartUploadProgress,
} from "@/lib/upload/multipart-upload";

export default function UploadStudio() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");

  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState("");
  const [thumbnailNotice, setThumbnailNotice] = useState("");
  const activeVideoFileRef = useRef<File | null>(null);
  const customThumbnailRef = useRef(false);

  const [step, setStep] = useState<UploadStep>("details");
  const [draft, setDraft] = useState<UploadDraft>(INITIAL_UPLOAD_DRAFT);
  const [error, setError] = useState("");

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadAttempted, setUploadAttempted] = useState(false);
  const [uploadedVideoId, setUploadedVideoId] = useState<string | null>(null);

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

  // Release thumbnail preview URL.
  useEffect(() => {
    if (!thumbnailPreview) return;

    return () => URL.revokeObjectURL(thumbnailPreview);
  }, [thumbnailPreview]);

  function handleFile(selectedFile: File) {
    setError("");
    setThumbnailNotice("");
    setUploadedVideoId(null);
    setUploadAttempted(false);

    activeVideoFileRef.current = selectedFile;
    customThumbnailRef.current = false;
    setThumbnailFile(null);
    setThumbnailPreview("");

    setPreviewUrl(URL.createObjectURL(selectedFile));
    setFile(selectedFile);

    setUploadProgress({
      uploadedBytes: 0,
      totalBytes: 0,
      percentage: 0,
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
    if (isUploading) return;

    activeVideoFileRef.current = null;
    customThumbnailRef.current = false;

    setFile(null);
    setPreviewUrl("");
    setThumbnailNotice("");

    removeThumbnail();

    setUploadedVideoId(null);
    setUploadAttempted(false);

    setUploadProgress({
      uploadedBytes: 0,
      totalBytes: 0,
      percentage: 0,
    });

    setStep("details");
    setError("");
  }

  // Start actual Backblaze B2 multipart upload.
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

    if (isUploading || uploadAttempted || uploadedVideoId) {
      return;
    }

    setError("");
    setIsUploading(true);
    setUploadAttempted(true);

    setUploadProgress({
      uploadedBytes: 0,
      totalBytes: file.size,
      percentage: 0,
    });

    try {
      const result = await uploadVideoMultipart(
        file,
        draft,
        (progress) => {
          setUploadProgress(progress);
        },
        thumbnailFile,
      );

      setUploadedVideoId(result.videoId);
      setError("");

      if (result.thumbnailWarning) {
        setThumbnailNotice(result.thumbnailWarning);
        return;
      }

      // Redirect to VEYRO homepage after successful upload
      router.replace("/");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Video upload failed. Please check your connection.",
      );
    } finally {
      setIsUploading(false);
    }
  }

  return (
    <main className="min-h-full w-full min-w-0 bg-[#0B0F19] px-4 py-6 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Page heading */}
        <div className="mb-8">
          <p className="mb-2 text-sm font-medium tracking-wider text-[#FF4757]">
            VEYRO CREATOR WORKSPACE
          </p>

          <h1 className="text-2xl font-bold sm:text-3xl">Upload video</h1>

          <p className="mt-2 text-sm text-gray-400">
            Share your creativity with the VEYRO community.
          </p>
        </div>

        <UploadStepper currentStep={step} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* Main workflow */}
          <section className="min-w-0 rounded-2xl border border-white/10 bg-[#101521] p-5 sm:p-7">
            {/* Details step */}
            {step === "details" && (
              <div className="space-y-8">
                <UploadFileStep
                  file={file}
                  previewUrl={previewUrl}
                  onFileSelect={handleFile}
                  onRemoveFile={changeFile}
                />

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
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-400">
                              {uploadProgress.uploadedBytes === 0
                                ? "Preparing secure upload..."
                                : "Uploading video to B2..."}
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
                            Keep this page open until the upload completes.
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

                          {uploadAttempted && (
                            <p className="mt-2 text-xs text-red-200/70">
                              This attempt may have created a draft or upload
                              session. Avoid starting another upload until the
                              failed attempt has been checked.
                            </p>
                          )}
                        </div>
                      )}

                      {/* Upload button */}
                      <button
                        type="button"
                        onClick={startUpload}
                        disabled={
                          !file ||
                          isUploading ||
                          uploadAttempted ||
                          !draft.audience
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4757] to-[#FFA502] px-6 py-3 font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        {isUploading ? (
                          <>
                            <Loader2 size={18} className="animate-spin" />
                            Uploading video...
                          </>
                        ) : uploadAttempted ? (
                          "Upload attempt failed"
                        ) : (
                          <>
                            <UploadCloud size={18} />
                            Upload to VEYRO
                          </>
                        )}
                      </button>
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
              <h3 className="text-sm font-semibold">Upload guidelines</h3>

              <ul className="mt-3 space-y-3 text-xs leading-5 text-gray-400">
                <li>• Maximum video size: 100 MB</li>
                <li>• Supported format: MP4 (H.264, up to 720p)</li>
                <li>• Creator storage cap: 2 GB</li>
                <li>• Upload content you have rights to use</li>
              </ul>
            </div>
          </aside>
        </div>

        <footer className="mt-8 text-center text-xs text-gray-600">
          © VEYRO Creator Studio · Watch. Create. Belong.
        </footer>
      </div>
    </main>
  );
}
