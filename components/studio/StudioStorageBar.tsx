import { HardDrive } from "lucide-react";
import { formatStorageBytes } from "@/features/videos/utils";

interface StudioStorageBarProps {
  usedBytes: number;
  quotaBytes: number;
}

export default function StudioStorageBar({
  usedBytes,
  quotaBytes,
}: StudioStorageBarProps) {
  const safeQuota = quotaBytes > 0 ? quotaBytes : 1;
  const percent = Math.min(100, Math.max(0, (usedBytes / safeQuota) * 100));
  const isNearLimit = percent >= 85;
  const isFull = percent >= 98;

  const barColorClass = isFull
    ? "bg-veyro-coral"
    : isNearLimit
      ? "bg-veyro-gold"
      : "bg-veyro-coral";

  return (
    <div className="rounded-card border border-slate-800 bg-veyro-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-control bg-veyro-surface-alt text-veyro-coral">
            <HardDrive className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-white">Channel storage</h2>
            <p className="text-xs text-veyro-muted">
              Includes active videos and drafts (failed drafts are excluded).
            </p>
          </div>
        </div>

        <div className="text-right">
          <p className="text-sm font-semibold text-white">
            {formatStorageBytes(usedBytes)} of {formatStorageBytes(quotaBytes)} used
          </p>
          <p className="text-xs text-veyro-muted">
            {percent.toFixed(percent > 0 && percent < 1 ? 1 : 0)}% of free tier
          </p>
        </div>
      </div>

      <div
        role="progressbar"
        aria-valuenow={Math.round(percent)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Channel storage usage"
        className="mt-4 h-2.5 w-full overflow-hidden rounded-pill bg-veyro-bg"
      >
        <div
          className={`h-full rounded-pill transition-[width] duration-300 ${barColorClass}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      {isNearLimit && (
        <p className="mt-2.5 text-xs text-veyro-gold">
          You are nearing your 2 GB storage cap. Delete unused drafts or videos to free up space.
        </p>
      )}
    </div>
  );
}
