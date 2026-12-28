import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { Avatar, TimeAgo } from "@/components/ui";
import VideoCardMenu from "@/components/home/VideoCardMenu";
import { LAUNCH_CITY, getLocalAreaBySlug } from "@/config/hubli-dharwad";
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
  const district = LAUNCH_CITY.multiDistrictEnabled
    ? getRegionBySlug(video.region)
    : null;
  const localArea = getLocalAreaBySlug(video.area);
  const locationLabel = localArea?.nameEn ?? district?.nameEn ?? null;
  const durationLabel = formatDurationBadge(video.duration_seconds);
  const videoHref = video.is_short
    ? `/shorts/${encodeURIComponent(video.id)}`
    : `/watch/${video.id}`;

  return (
    <article className="group min-w-0">
      <Link
        href={videoHref}
        aria-label={`Watch ${video.title}`}
        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral lg:rounded-xl"
      >
        <div className="relative -mx-4 aspect-video overflow-hidden bg-veyro-surface sm:mx-0 sm:rounded-xl">
          {video.thumbnail_url ? (
            <Image
              src={video.thumbnail_url}
              alt={`${video.title} thumbnail`}
              fill
              priority={priority}
              loading={priority ? undefined : "lazy"}
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) calc(50vw - 32px), 33vw"
              className="object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-bg px-4 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-pill bg-white/5 text-white/85">
                <Play size={20} fill="currentColor" aria-hidden="true" />
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-veyro-muted">
                {video.category || "VEYRO"}
              </span>
            </div>
          )}

          {durationLabel && (
            <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-xs font-medium tabular-nums text-white">
              {durationLabel}
            </span>
          )}
        </div>
      </Link>

      <div className="mt-3 flex items-start gap-3">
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
              size="sm"
              ring={!channel?.avatar_url}
            />
          </Link>
        ) : (
          <Avatar
            src={channel?.avatar_url}
            alt={`${channelName} avatar`}
            name={channelName}
            size="sm"
            ring={!channel?.avatar_url}
          />
        )}

        <div className="min-w-0 flex-1">
          <Link
            href={videoHref}
            className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug text-white transition group-hover:text-white/90">
              {video.title}
            </h3>
          </Link>

          <p className="mt-1 flex items-center gap-1.5 text-[13px] text-veyro-muted">
            {channelHref ? (
              <Link
                href={channelHref}
                className="truncate rounded-sm transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                {channelName}
              </Link>
            ) : (
              <span className="truncate">{channelName}</span>
            )}
            {locationLabel && (
              <span
                title={locationLabel}
                aria-label={locationLabel}
                className="inline-block h-2 w-2 shrink-0 rounded-full bg-veyro-gold"
              />
            )}
          </p>

          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[13px] text-veyro-muted">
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
            {video.is_short && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-veyro-coral">Short</span>
              </>
            )}
          </p>
        </div>

        <VideoCardMenu
          videoHref={videoHref}
          videoTitle={video.title}
          channelHref={channelHref}
          channelName={channelName}
        />
      </div>
    </article>
  );
}
