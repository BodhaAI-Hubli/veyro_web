"use client";

import { useRef } from "react";
import Image from "next/image";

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

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      alert("Choose a JPG, PNG or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert("Thumbnail must be smaller than 5 MB.");
      event.target.value = "";
      return;
    }

    onSelect(file);
    event.target.value = "";
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-white">Video thumbnail</h3>
        <p className="mt-1 text-xs text-gray-400">
          Upload a custom thumbnail. JPG, PNG or WebP, maximum 5 MB.
        </p>
      </div>

      {previewUrl ? (
        <div className="space-y-3">
          <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10">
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
              className="rounded-lg border border-white/10 px-4 py-2 text-xs text-white hover:bg-white/5"
            >
              Change thumbnail
            </button>

            <button
              type="button"
              onClick={onRemove}
              className="rounded-lg border border-red-500/20 px-4 py-2 text-xs text-red-400 hover:bg-red-500/10"
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-[#0B0F19] transition hover:border-[#FF4757]"
        >
          <span className="text-3xl text-gray-500">＋</span>
          <span className="mt-2 text-sm font-medium text-white">
            Upload thumbnail
          </span>
          <span className="mt-1 text-xs text-gray-500">
            Select an image from your device
          </span>
        </button>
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
