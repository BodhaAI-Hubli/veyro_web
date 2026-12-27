import Image from "next/image";
import Link from "next/link";
import { PauseCircle, Play } from "lucide-react";
import {
  formatDurationBadge,
  getVideoChannel,
  type HistoryVideoItem,
} from "@/features/videos";

export default function YouHistoryRow({
  items,
  paused,
}: {
  items: HistoryVideoItem[];
  paused: boolean;
}) {
  if (paused) {
    return (
      <section aria-label="Watch history status">
        <Link
          href="/history"
          className="flex min-h-12 items-center gap-2.5 rounded-card border border-white/[0.08] bg-veyro-surface px-4 py-3 text-sm text-veyro-secondary transition hover:border-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <PauseCircle
            size={18}
            className="shrink-0 text-veyro-gold"
            aria-hidden="true"
          />
          <span>Watch history is paused</span>
        </Link>
      </section>
    );
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <section aria-label="Recent watch history" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">History</h2>
        <Link
          href="/history"
          className="inline-flex min-h-11 items-center rounded-pill px-2.5 text-xs font-semibold text-veyro-coral transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          View all
        </Link>
      </div>

      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        {items.slice(0, 10).map((video) => {
          const channel = getVideoChannel(video);
          const channelName = channel?.channel_name ?? "VEYRO Creator";
          const durationLabel = formatDurationBadge(video.duration_seconds);
          const videoHref = video.is_short
            ? `/shorts?v=${encodeURIComponent(video.id)}`
            : `/watch/${video.id}`;

          return (
            <Link
              key={video.id}
              href={videoHref}
              className="group w-44 shrink-0 rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <div className="relative aspect-video overflow-hidden rounded-xl bg-veyro-surface">
                {video.thumbnail_url ? (
                  <Image
                    src={video.thumbnail_url}
                    alt={`${video.title} thumbnail`}
                    fill
                    loading="lazy"
                    sizes="176px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center bg-veyro-surface-alt text-veyro-muted">
                    <Play size={18} fill="currentColor" aria-hidden="true" />
                  </div>
                )}

                {durationLabel && (
                  <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white">
                    {durationLabel}
                  </span>
                )}
              </div>

              <h3 className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-white group-hover:text-white/90">
                {video.title}
              </h3>
              <p className="mt-0.5 truncate text-[11px] text-veyro-muted">
                {channelName}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
