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

export default function VideoCard({ video }: { video: FeedVideo }) {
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
              sizes="(max-width: 480px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
              unoptimized
              className="object-cover transition duration-300 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-coral/20 px-4 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-pill border border-white/10 bg-white/5 text-white/85">
                <Play size={22} fill="currentColor" aria-hidden="true" />
              </span>
              {video.category && (
                <span className="max-w-full truncate text-[11px] font-medium text-veyro-muted">
                  {video.category}
                </span>
              )}
            </div>
          )}

          {durationLabel && (
            <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-white">
              {durationLabel}
            </span>
          )}

          <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/20">
            <span className="flex h-12 w-12 items-center justify-center rounded-pill bg-veyro-coral/90 text-white opacity-0 transition group-hover:opacity-100">
              <Play size={20} fill="currentColor" aria-hidden="true" />
            </span>
          </div>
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

          <p className="mt-1 text-xs text-veyro-muted">
            {formatViews(video.view_count)}
            {hasPublishedDate && (
              <>
                {" · "}
                <TimeAgo dateTime={video.created_at} />
              </>
            )}
          </p>

          {(video.is_short || video.language || district) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {video.is_short && (
                <span className="inline-block rounded-md border border-veyro-coral/35 bg-veyro-coral/15 px-2 py-1 text-[10px] font-semibold text-veyro-coral">
                  Short
                </span>
              )}
              {video.language && (
                <span className="inline-block rounded-md border border-white/10 px-2 py-1 text-[10px] text-veyro-secondary">
                  {video.language}
                </span>
              )}
              {district && (
                <span className="inline-flex items-center gap-1 rounded-md border border-veyro-gold/25 bg-veyro-gold/10 px-2 py-1 text-[10px] font-medium text-veyro-gold">
                  <MapPin className="h-2.5 w-2.5" aria-hidden="true" />
                  <span>{district.nameEn}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
