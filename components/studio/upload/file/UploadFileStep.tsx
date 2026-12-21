"use client";

import { useState } from "react";

import FileDropzone from "./FileDropzone";
import FilePreview from "./FilePreview";
import { validateVideoFile } from "./file-validation";

interface UploadFileStepProps {
  preferShort?: boolean;
  file: File | null;
  previewUrl: string;
  onFileSelect: (file: File) => void;
  onRemoveFile: () => void;
}

export default function UploadFileStep({
  preferShort = false,
  file,
  previewUrl,
  onFileSelect,
  onRemoveFile,
}: UploadFileStepProps) {
  const [error, setError] = useState("");

  function handleFileSelect(selectedFile: File) {
    const validationError = validateVideoFile(selectedFile);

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
        {preferShort ? "Select your Short or video" : "Select your video"}
      </h2>

      <p className="mt-2 text-sm text-gray-400">
        {preferShort
          ? "Qualifying vertical or square H.264 MP4 clips (≤ 60s, ≤ 50 MB) are automatically shown in Shorts."
          : "Drag and drop your H.264 MP4 file or browse your device."}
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
        <FileDropzone preferShort={preferShort} onFileSelect={handleFileSelect} />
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
