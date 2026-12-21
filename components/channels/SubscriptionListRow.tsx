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
  type FeedVideo,
} from "@/features/videos";

export default function SubscriptionListRow({ video }: { video: FeedVideo }) {
  const channel = getVideoChannel(video);
  const channelName = channel?.channel_name ?? "VEYRO Creator";
  const channelHref = channel?.handle
    ? `/channel/${encodeURIComponent(channel.handle)}`
    : null;
  const hasPublishedDate = Boolean(formatFixedUtcDate(video.created_at));
  const durationLabel = formatDurationBadge(video.duration_seconds);
  const snippet = video.description?.trim() ?? "";
  const district = getRegionBySlug(video.region);

  return (
    <article className="group flex flex-col gap-3 rounded-card border border-white/[0.06] bg-veyro-surface/40 p-3 transition hover:border-white/15 hover:bg-veyro-surface/75 sm:flex-row sm:gap-4">
      <Link
        href={`/watch/${video.id}`}
        aria-label={`Watch ${video.title}`}
        className="relative aspect-video w-full shrink-0 overflow-hidden rounded-control border border-white/[0.06] bg-veyro-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral sm:w-60"
      >
        {video.thumbnail_url ? (
          <Image
            src={video.thumbnail_url}
            alt={`${video.title} thumbnail`}
            fill
            sizes="(max-width: 640px) 100vw, 240px"
            unoptimized
            className="object-cover transition duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-coral/20 px-4 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-pill border border-white/10 bg-white/5 text-white/85">
              <Play size={20} fill="currentColor" aria-hidden="true" />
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
      </Link>

      <div className="min-w-0 flex-1 py-0.5">
        <Link
          href={`/watch/${video.id}`}
          className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <h3 className="line-clamp-2 text-base font-semibold leading-snug text-white transition group-hover:text-veyro-gold">
            {video.title}
          </h3>
        </Link>

        <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-veyro-muted">
          <span>{formatViews(video.view_count)}</span>
          {hasPublishedDate && (
            <>
              <span>·</span>
              <TimeAgo dateTime={video.created_at} />
            </>
          )}
          {district && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-veyro-gold">
                <MapPin className="h-3 w-3" aria-hidden="true" />
                <span>{district.nameEn}</span>
              </span>
            </>
          )}
        </p>

        <div className="mt-2.5 flex items-center gap-2">
          {channelHref ? (
            <Link
              href={channelHref}
              className="flex min-w-0 items-center gap-2 rounded-sm text-xs text-veyro-secondary hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Avatar
                src={channel?.avatar_url}
                alt={`${channelName} avatar`}
                name={channelName}
                size="sm"
                ring={!channel?.avatar_url}
              />
              <span className="truncate font-medium">{channelName}</span>
            </Link>
          ) : (
            <div className="flex min-w-0 items-center gap-2 text-xs text-veyro-secondary">
              <Avatar
                src={channel?.avatar_url}
                alt={`${channelName} avatar`}
                name={channelName}
                size="sm"
                ring={!channel?.avatar_url}
              />
              <span className="truncate font-medium">{channelName}</span>
            </div>
          )}
        </div>

        {snippet && (
          <p className="mt-2.5 line-clamp-2 text-xs leading-5 text-veyro-muted">
            {snippet}
          </p>
        )}
      </div>
    </article>
  );
}
