"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { validateThumbnailFile } from "@/features/upload/thumbnail-capture";

interface VideoThumbnailInputProps {
  previewUrl: string;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

export default function VideoThumbnailInput({
  previewUrl,
  onSelect,
  onRemove,
}: VideoThumbnailInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [validationError, setValidationError] = useState("");

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    const message = validateThumbnailFile(file);
    if (message) {
      setValidationError(message);
      event.target.value = "";
      return;
    }

    setValidationError("");
    onSelect(file);
    event.target.value = "";
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-white">Video thumbnail</h3>
        <p className="mt-1 text-xs text-veyro-muted">
          Auto-captured from your video, or upload a custom JPG, PNG, or WebP
          image (max 2 MB).
        </p>
      </div>

      {previewUrl ? (
        <div className="space-y-3">
          <div className="relative aspect-video overflow-hidden rounded-control border border-white/10">
            <Image
              src={previewUrl}
              alt="Video thumbnail preview"
              fill
              unoptimized
              className="object-cover"
            />
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="rounded-lg border border-white/10 px-4 py-2 text-xs text-white transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              Change thumbnail
            </button>

            <button
              type="button"
              onClick={() => {
                setValidationError("");
                onRemove();
              }}
              className="rounded-lg border border-red-500/20 px-4 py-2 text-xs text-red-400 transition hover:bg-red-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex aspect-video w-full flex-col items-center justify-center rounded-control border border-dashed border-white/20 bg-veyro-bg transition hover:border-veyro-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <span className="text-3xl text-slate-500" aria-hidden="true">
            ＋
          </span>
          <span className="mt-2 text-sm font-medium text-white">
            Upload thumbnail
          </span>
          <span className="mt-1 text-xs text-veyro-muted">
            JPG, PNG, or WebP · max 2 MB
          </span>
        </button>
      )}

      {validationError && (
        <p role="alert" className="text-xs text-red-400">
          {validationError}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleChange}
        className="hidden"
      />
    </div>
  );
}
