"use client";

import { useState } from "react";

import FileDropzone from "./FileDropzone";
import FilePreview from "./FilePreview";
import { validateVideoFile } from "./file-validation";
import type { UploadMode } from "../types";

interface UploadFileStepProps {
  mode?: UploadMode;
  file: File | null;
  previewUrl: string;
  onFileSelect: (file: File) => void;
  onRemoveFile: () => void;
}

export default function UploadFileStep({
  mode = "video",
  file,
  previewUrl,
  onFileSelect,
  onRemoveFile,
}: UploadFileStepProps) {
  const [error, setError] = useState("");

  function handleFileSelect(selectedFile: File) {
    const validationError = validateVideoFile(selectedFile, mode);

    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    onFileSelect(selectedFile);
  }

  return (
    <div>
      <h2 className="text-xl font-semibold">
        {mode === "short" ? "Select your Short" : "Select your video"}
      </h2>

      <p className="mt-2 text-sm text-gray-400">
        {mode === "short"
          ? "Choose a vertical or square H.264 MP4 up to 60 seconds and 50 MB."
          : "Drag and drop your MP4 file or browse your device."}
      </p>

      {file && previewUrl ? (
        <FilePreview
          file={file}
          previewUrl={previewUrl}
          onRemove={() => {
            setError("");
            onRemoveFile();
          }}
        />
      ) : (
        <FileDropzone mode={mode} onFileSelect={handleFileSelect} />
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
        >
          {error}
        </div>
      )}
    </div>
  );
}
