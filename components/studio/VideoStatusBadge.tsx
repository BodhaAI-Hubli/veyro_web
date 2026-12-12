"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Info, Loader2 } from "lucide-react";
import type { VideoStatus, VideoStatusTone } from "@/features/videos";
import {
  formatCreatorProcessingError,
  getVideoStatusBadgeMeta,
} from "@/features/videos/utils";

interface VideoStatusBadgeProps {
  status: VideoStatus | string;
  processingError?: string | null;
  showDescription?: boolean;
}

const TONE_STYLES: Record<VideoStatusTone, string> = {
  muted: "border-slate-700 bg-slate-800/70 text-veyro-muted",
  info: "border-sky-500/30 bg-sky-500/10 text-sky-300",
  warning: "border-veyro-gold/40 bg-veyro-gold/10 text-veyro-gold",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  danger: "border-veyro-coral/40 bg-veyro-coral/10 text-veyro-coral",
};

function renderToneIcon(status: VideoStatus) {
  if (status === "ready") return <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />;
  if (status === "failed") return <AlertCircle className="h-3.5 w-3.5 shrink-0" />;
  if (status === "processing") {
    return <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />;
  }
  if (status === "uploaded") return <Info className="h-3.5 w-3.5 shrink-0" />;
  return <Clock className="h-3.5 w-3.5 shrink-0" />;
}

export default function VideoStatusBadge({
  status,
  processingError,
  showDescription = false,
}: VideoStatusBadgeProps) {
  const [showFailureReason, setShowFailureReason] = useState(false);
  const meta = getVideoStatusBadgeMeta(status);
  const isFailed = meta.status === "failed";

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span
          title={meta.description}
          className={`inline-flex items-center gap-1.5 rounded-pill border px-2.5 py-0.5 text-xs font-semibold ${TONE_STYLES[meta.tone]}`}
        >
          {renderToneIcon(meta.status)}
          <span>{meta.label}</span>
        </span>

        {isFailed && (
          <button
            type="button"
            onClick={() => setShowFailureReason((prev) => !prev)}
            className="text-xs font-medium text-veyro-coral underline-offset-2 hover:underline"
          >
            {showFailureReason ? "Hide reason" : "Why did this fail?"}
          </button>
        )}
      </div>

      {showDescription && !isFailed && (
        <p className="text-xs text-veyro-muted">{meta.description}</p>
      )}

      {isFailed && showFailureReason && (
        <p className="rounded-control border border-veyro-coral/25 bg-veyro-coral/10 px-3 py-2 text-xs text-veyro-secondary">
          {formatCreatorProcessingError(processingError)}
        </p>
      )}
    </div>
  );
}
