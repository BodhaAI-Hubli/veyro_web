"use client";

import { useState } from "react";

import FileDropzone from "./FileDropzone";
import FilePreview from "./FilePreview";
import { validateVideoFile } from "./file-validation";

interface UploadFileStepProps {
  file: File | null;
  previewUrl: string;
  onFileSelect: (file: File) => void;
  onRemoveFile: () => void;
}

export default function UploadFileStep({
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
      <h2 className="text-xl font-semibold">Select your video</h2>

      <p className="mt-2 text-sm text-gray-400">
        Drag and drop your video file or browse your device.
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
        <FileDropzone onFileSelect={handleFileSelect} />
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
