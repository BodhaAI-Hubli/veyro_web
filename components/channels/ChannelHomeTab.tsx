import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Clapperboard, Film, Play, Video } from "lucide-react";
import VideoCard from "@/components/home/VideoCard";
import { EmptyState, TimeAgo } from "@/components/ui";
import type { ChannelHomeShelves } from "@/features/channels/types";
import { formatDurationBadge, formatViews } from "@/features/videos";

function ShortMiniCard({ video }: { video: ChannelHomeShelves["shorts"][number] }) {
  const duration = formatDurationBadge(video.duration_seconds);

  return (
    <Link
      href={`/shorts/${video.id}`}
      className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
    >
      <div className="relative aspect-[9/16] w-full overflow-hidden rounded-control bg-veyro-surface">
        {video.thumbnail_url ? (
          <Image
            src={video.thumbnail_url}
            alt={video.title}
            fill
            sizes="(max-width: 640px) 45vw, 180px"
            unoptimized
            className="object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-veyro-muted">
            <Clapperboard className="h-7 w-7" aria-hidden="true" />
          </div>
        )}
        {duration && (
          <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
            {duration}
          </span>
        )}
      </div>
      <h3 className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-white group-hover:text-veyro-coral">
        {video.title}
      </h3>
      <p className="mt-0.5 text-[11px] text-veyro-muted">
        {formatViews(video.view_count)}
      </p>
    </Link>
  );
}

export default function ChannelHomeTab({
  handle,
  channelName,
  shelves,
}: {
  handle: string;
  channelName: string;
  shelves: ChannelHomeShelves;
}) {
  const encodedHandle = encodeURIComponent(handle);
  const { featuredVideo, latestVideos, popularVideos, shorts, loadError } =
    shelves;

  if (loadError) {
    return (
      <EmptyState
        title="Unable to load channel content"
        message="This channel's videos could not be loaded right now. Please try again later."
      />
    );
  }

  const hasAnyContent =
    Boolean(featuredVideo) ||
    latestVideos.length > 0 ||
    popularVideos.length > 0 ||
    shorts.length > 0;

  if (!hasAnyContent) {
    return (
      <EmptyState
        icon={<Video size={24} className="text-veyro-muted" aria-hidden="true" />}
        title="No videos yet"
        message={`${channelName} hasn't published any public videos yet.`}
      />
    );
  }

  return (
    <div className="space-y-10">
      {/* Featured video */}
      {featuredVideo && (
        <section aria-label="Featured video">
          <Link
            href={
              featuredVideo.is_short
                ? `/shorts/${featuredVideo.id}`
                : `/watch/${featuredVideo.id}`
            }
            className="group grid gap-5 rounded-card border border-white/10 bg-veyro-surface p-4 transition hover:border-veyro-coral/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral md:grid-cols-[minmax(0,420px)_minmax(0,1fr)] md:items-center"
          >
            <div className="relative aspect-video w-full overflow-hidden rounded-control bg-veyro-bg">
              {featuredVideo.thumbnail_url ? (
                <Image
                  src={featuredVideo.thumbnail_url}
                  alt={featuredVideo.title}
                  fill
                  sizes="(max-width: 768px) 100vw, 420px"
                  unoptimized
                  className="object-cover transition duration-300 group-hover:scale-[1.02]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-veyro-muted">
                  <Film className="h-8 w-8" aria-hidden="true" />
                </div>
              )}
              <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-pill bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-white">
                <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>Featured</span>
              </span>
            </div>

            <div className="min-w-0 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-veyro-gold">
                Featured video
              </p>
              <h2 className="line-clamp-2 text-lg font-bold text-white group-hover:text-veyro-coral sm:text-xl">
                {featuredVideo.title}
              </h2>
              <p className="flex flex-wrap items-center gap-2 text-xs text-veyro-muted">
                <span>{formatViews(featuredVideo.view_count)}</span>
                {featuredVideo.created_at && (
                  <>
                    <span aria-hidden="true">·</span>
                    <TimeAgo dateTime={featuredVideo.created_at} />
                  </>
                )}
              </p>
              {featuredVideo.description && (
                <p className="line-clamp-3 text-sm leading-6 text-veyro-secondary">
                  {featuredVideo.description}
                </p>
              )}
            </div>
          </Link>
        </section>
      )}

      {/* Latest shelf */}
      {latestVideos.length > 0 && (
        <section aria-labelledby="channel-latest-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="channel-latest-heading"
              className="text-lg font-bold text-white"
            >
              Latest videos
            </h2>
            <Link
              href={`/channel/${encodedHandle}?tab=videos`}
              className="inline-flex min-h-9 items-center gap-1 rounded-pill px-2.5 text-xs font-semibold text-veyro-muted transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <span>See all</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {latestVideos.map((video) => (
              <VideoCard key={`latest-${video.id}`} video={video} />
            ))}
          </div>
        </section>
      )}

      {/* Popular shelf */}
      {popularVideos.length > 1 && (
        <section aria-labelledby="channel-popular-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="channel-popular-heading"
              className="text-lg font-bold text-white"
            >
              Popular videos
            </h2>
            <Link
              href={`/channel/${encodedHandle}?tab=videos&sort=popular`}
              className="inline-flex min-h-9 items-center gap-1 rounded-pill px-2.5 text-xs font-semibold text-veyro-muted transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <span>See all</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {popularVideos.map((video) => (
              <VideoCard key={`popular-${video.id}`} video={video} />
            ))}
          </div>
        </section>
      )}

      {/* Shorts shelf */}
      {shorts.length > 0 && (
        <section aria-labelledby="channel-shorts-heading" className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2
              id="channel-shorts-heading"
              className="inline-flex items-center gap-2 text-lg font-bold text-white"
            >
              <Clapperboard
                className="h-4 w-4 text-veyro-coral"
                aria-hidden="true"
              />
              <span>Shorts</span>
            </h2>
            <Link
              href={`/channel/${encodedHandle}?tab=shorts`}
              className="inline-flex min-h-9 items-center gap-1 rounded-pill px-2.5 text-xs font-semibold text-veyro-muted transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <span>See all</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {shorts.map((video) => (
              <ShortMiniCard key={`short-${video.id}`} video={video} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
