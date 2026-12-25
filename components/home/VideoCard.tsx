import Image from "next/image";
import Link from "next/link";
import { MapPin, Play } from "lucide-react";
import { Avatar, TimeAgo } from "@/components/ui";
import { getRegionBySlug } from "@/config/regions";
import {
  formatDurationBadge,
  formatFixedUtcDate,
  formatViews,
  getVideoChannel,
  type FeedChannel,
  type FeedVideo,
} from "@/features/videos";

export type { FeedChannel, FeedVideo };

export default function VideoCard({
  video,
  priority = false,
}: {
  video: FeedVideo;
  priority?: boolean;
}) {
  const channel = getVideoChannel(video);
  const channelHref = channel?.handle
    ? `/channel/${encodeURIComponent(channel.handle)}`
    : null;
  const channelName = channel?.channel_name ?? "VEYRO Creator";
  const hasPublishedDate = Boolean(formatFixedUtcDate(video.created_at));
  const district = getRegionBySlug(video.region);
  const durationLabel = formatDurationBadge(video.duration_seconds);
  const videoHref = video.is_short
    ? `/shorts?v=${encodeURIComponent(video.id)}`
    : `/watch/${video.id}`;

  return (
    <article className="group min-w-0">
      <Link
        href={videoHref}
        aria-label={`Watch ${video.title}`}
        className="block rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
      >
        <div className="relative aspect-video overflow-hidden rounded-control border border-white/[0.06] bg-veyro-surface">
          {video.thumbnail_url ? (
            <Image
              src={video.thumbnail_url}
              alt={`${video.title} thumbnail`}
              fill
              priority={priority}
              loading={priority ? undefined : "lazy"}
              sizes="(max-width: 639px) calc(100vw - 32px), (max-width: 1023px) calc(50vw - 32px), 360px"
              className="object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-bg px-4 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-pill border border-white/10 bg-white/5 text-white/85">
                <Play size={20} fill="currentColor" aria-hidden="true" />
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-veyro-muted">
                {video.category || "VEYRO"}
              </span>
            </div>
          )}

          {durationLabel && (
            <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
              {durationLabel}
            </span>
          )}
        </div>
      </Link>

      <div className="mt-3 flex gap-3">
        {channelHref ? (
          <Link
            href={channelHref}
            aria-label={`Visit ${channelName} channel`}
            className="shrink-0 rounded-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <Avatar
              src={channel?.avatar_url}
              alt={`${channelName} avatar`}
              name={channelName}
              size="md"
              ring={!channel?.avatar_url}
            />
          </Link>
        ) : (
          <Avatar
            src={channel?.avatar_url}
            alt={`${channelName} avatar`}
            name={channelName}
            size="md"
            ring={!channel?.avatar_url}
          />
        )}

        <div className="min-w-0 flex-1">
          <Link
            href={videoHref}
            className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-white transition group-hover:text-white/90">
              {video.title}
            </h3>
          </Link>

          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-veyro-muted">
            {channelHref ? (
              <Link
                href={channelHref}
                className="max-w-full truncate rounded-sm transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                {channelName}
              </Link>
            ) : (
              <span className="max-w-full truncate">{channelName}</span>
            )}
            <span aria-hidden="true">·</span>
            <span>{formatViews(video.view_count)}</span>
            {hasPublishedDate && (
              <>
                <span aria-hidden="true">·</span>
                <TimeAgo dateTime={video.created_at} />
              </>
            )}
            {video.language && (
              <>
                <span aria-hidden="true">·</span>
                <span>{video.language}</span>
              </>
            )}
          </p>

          {(video.is_short || district) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {video.is_short && (
                <span className="inline-block rounded-md border border-veyro-coral/35 bg-veyro-coral/15 px-2 py-0.5 text-[10px] font-semibold text-veyro-coral">
                  Short
                </span>
              )}
              {district && (
                <span className="inline-flex items-center gap-1 rounded-md border border-veyro-gold/30 bg-veyro-gold/15 px-2 py-0.5 text-[10px] font-semibold text-veyro-gold">
                  <MapPin className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>LOCAL · {district.nameEn}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
