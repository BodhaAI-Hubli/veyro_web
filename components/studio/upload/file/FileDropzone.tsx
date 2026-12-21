"use client";

import { useRef, useState } from "react";

interface FileDropzoneProps {
  preferShort?: boolean;
  onFileSelect: (file: File) => void;
}

export default function FileDropzone({
  preferShort = false,
  onFileSelect,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);

    const file = event.dataTransfer.files?.[0];

    if (file) {
      onFileSelect(file);
    }
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) {
          setIsDragging(false);
        }
      }}
      onDrop={handleDrop}
      className={`mt-7 flex min-h-[300px] flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
        isDragging
          ? "border-[#FFA502] bg-[#FFA502]/10"
          : "border-white/15 bg-[#0B0F19]"
      }`}
    >
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5 text-3xl">
        ↑
      </div>

      <h3 className="text-lg font-semibold">
        Drag and drop video files to upload
      </h3>

      <p className="mt-2 text-sm text-gray-500">
        Select an MP4 video from your device.
      </p>

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="mt-6 rounded-xl bg-gradient-to-r from-[#FF4757] to-[#FFA502] px-7 py-3 text-sm font-bold text-white transition hover:brightness-110"
      >
        Select files
      </button>

      <input
        ref={inputRef}
        type="file"
        accept="video/mp4"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];

          if (file) {
            onFileSelect(file);
          }

          // Allow selecting the same file again.
          event.target.value = "";
        }}
      />

      <p className="mt-5 text-xs text-gray-500">
        {preferShort
          ? "H.264 MP4 · Shorts: vertical/square, up to 60s, max 50 MB (normal videos up to 100 MB)"
          : "H.264 MP4 · Up to 720p · Max 100 MB (Shorts: ≤60s, vertical/square, ≤50 MB)"}
      </p>
    </div>
  );
}
