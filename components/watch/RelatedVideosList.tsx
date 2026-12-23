"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Play } from "lucide-react";
import { EmptyState, TimeAgo } from "@/components/ui";
import {
  formatDurationBadge,
  formatFixedUtcDate,
  formatViews,
  getVideoChannel,
  type FeedVideo,
} from "@/features/videos";
import {
  filterRelatedVideos,
  type RelatedVideosFilter,
} from "./watch-player-utils";

interface RelatedVideosListProps {
  videos: FeedVideo[];
  currentChannelName?: string | null;
  currentChannelHandle?: string | null;
  currentLanguage?: string | null;
  autoplayEnabled?: boolean;
  onToggleAutoplay?: (enabled: boolean) => void;
}

export default function RelatedVideosList({
  videos,
  currentChannelName,
  currentChannelHandle,
  currentLanguage,
  autoplayEnabled = false,
  onToggleAutoplay,
}: RelatedVideosListProps) {
  const [activeFilter, setActiveFilter] = useState<RelatedVideosFilter>("all");

  const channelMatches = currentChannelHandle
    ? filterRelatedVideos(videos, "channel", {
        channelHandle: currentChannelHandle,
      })
    : [];
  const languageMatches = currentLanguage
    ? filterRelatedVideos(videos, "language", { language: currentLanguage })
    : [];

  const hasChannelChip = channelMatches.length > 0;
  const hasLanguageChip = languageMatches.length > 0;

  const effectiveFilter: RelatedVideosFilter =
    activeFilter === "channel" && !hasChannelChip
      ? "all"
      : activeFilter === "language" && !hasLanguageChip
        ? "all"
        : activeFilter;

  const visibleVideos = filterRelatedVideos(videos, effectiveFilter, {
    channelHandle: currentChannelHandle,
    language: currentLanguage,
  });

  return (
    <aside aria-label="More videos" className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold text-white">Up next</h2>

        {onToggleAutoplay && (
          <button
            type="button"
            role="switch"
            aria-checked={autoplayEnabled}
            aria-label="Autoplay next video"
            onClick={() => onToggleAutoplay(!autoplayEnabled)}
            className="inline-flex min-h-10 items-center gap-2 rounded-pill px-2 text-xs font-medium text-veyro-secondary transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <span>Autoplay</span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-pill transition ${
                autoplayEnabled ? "bg-veyro-coral" : "bg-veyro-surface"
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition ${
                  autoplayEnabled ? "translate-x-4" : "translate-x-1"
                }`}
              />
            </span>
          </button>
        )}
      </div>

      {videos.length > 0 && (hasChannelChip || hasLanguageChip) && (
        <div
          role="group"
          aria-label="Filter suggested videos"
          className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <button
            type="button"
            onClick={() => setActiveFilter("all")}
            aria-pressed={effectiveFilter === "all"}
            className={`h-8 shrink-0 rounded-pill px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
              effectiveFilter === "all"
                ? "bg-white text-veyro-bg"
                : "border border-white/10 bg-veyro-surface text-veyro-secondary hover:bg-veyro-surface-alt hover:text-white"
            }`}
          >
            All
          </button>

          {hasChannelChip && (
            <button
              type="button"
              onClick={() => setActiveFilter("channel")}
              aria-pressed={effectiveFilter === "channel"}
              className={`h-8 max-w-[200px] shrink-0 truncate rounded-pill px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                effectiveFilter === "channel"
                  ? "bg-white text-veyro-bg"
                  : "border border-white/10 bg-veyro-surface text-veyro-secondary hover:bg-veyro-surface-alt hover:text-white"
              }`}
            >
              From {currentChannelName?.trim() || "this channel"}
            </button>
          )}

          {hasLanguageChip && currentLanguage && (
            <button
              type="button"
              onClick={() => setActiveFilter("language")}
              aria-pressed={effectiveFilter === "language"}
              className={`h-8 shrink-0 rounded-pill px-3 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                effectiveFilter === "language"
                  ? "bg-white text-veyro-bg"
                  : "border border-white/10 bg-veyro-surface text-veyro-secondary hover:bg-veyro-surface-alt hover:text-white"
              }`}
            >
              {currentLanguage}
            </button>
          )}
        </div>
      )}

      {visibleVideos.length === 0 ? (
        <EmptyState
          title="No other videos yet"
          message="More public videos will appear here as creators publish them."
        />
      ) : (
        <div className="space-y-2.5">
          {visibleVideos.map((video) => {
            const channel = getVideoChannel(video);
            const channelName = channel?.channel_name ?? "VEYRO Creator";
            const channelHref = channel?.handle
              ? `/channel/${encodeURIComponent(channel.handle)}`
              : null;
            const hasPublishedDate = Boolean(
              formatFixedUtcDate(video.created_at),
            );
            const durationLabel = formatDurationBadge(video.duration_seconds);

            return (
              <article
                key={video.id}
                className="group flex gap-3 rounded-control p-1 transition hover:bg-veyro-surface/60"
              >
                <Link
                  href={`/watch/${video.id}`}
                  aria-label={`Watch ${video.title}`}
                  className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-lg border border-white/[0.06] bg-veyro-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral sm:w-40 xl:w-44"
                >
                  {video.thumbnail_url ? (
                    <Image
                      src={video.thumbnail_url}
                      alt={`${video.title} thumbnail`}
                      fill
                      sizes="176px"
                      unoptimized
                      className="object-cover transition duration-300 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-coral/20">
                      <Play
                        size={20}
                        fill="currentColor"
                        className="text-white/80"
                        aria-hidden="true"
                      />
                    </div>
                  )}

                  {durationLabel && (
                    <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                      {durationLabel}
                    </span>
                  )}
                </Link>

                <div className="min-w-0 flex-1 py-0.5">
                  <Link
                    href={`/watch/${video.id}`}
                    className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                  >
                    <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-white transition group-hover:text-veyro-gold">
                      {video.title}
                    </h3>
                  </Link>

                  {channelHref ? (
                    <Link
                      href={channelHref}
                      className="mt-1 block truncate text-xs text-veyro-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                    >
                      {channelName}
                    </Link>
                  ) : (
                    <p className="mt-1 truncate text-xs text-veyro-muted">
                      {channelName}
                    </p>
                  )}

                  <p className="mt-0.5 text-xs text-veyro-muted">
                    {formatViews(video.view_count)}
                    {hasPublishedDate && (
                      <>
                        {" · "}
                        <TimeAgo dateTime={video.created_at} />
                      </>
                    )}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </aside>
  );
}
