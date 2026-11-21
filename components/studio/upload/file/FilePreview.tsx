"use client";

import { formatFileSize } from "../types";

interface FilePreviewProps {
  file: File;
  previewUrl: string;
  onRemove: () => void;
}

export default function FilePreview({
  file,
  previewUrl,
  onRemove,
}: FilePreviewProps) {
  return (
    <div className="mt-7 rounded-2xl border border-white/10 bg-[#0B0F19] p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold">Selected video</h3>

        <button
          type="button"
          onClick={onRemove}
          className="text-sm text-red-400 transition hover:text-red-300"
        >
          Remove
        </button>
      </div>

      <video
        src={previewUrl}
        controls
        playsInline
        className="mt-5 aspect-video w-full rounded-xl bg-black object-contain"
      />

      <div className="mt-4 min-w-0">
        <p className="break-all text-sm font-medium">{file.name}</p>

        <p className="mt-1 text-xs text-gray-500">
          {formatFileSize(file.size)}
        </p>
      </div>

      <div className="mt-4 rounded-lg bg-white/5 p-3">
        <p className="text-xs text-green-400">Video selected successfully</p>
      </div>
    </div>
  );
}
