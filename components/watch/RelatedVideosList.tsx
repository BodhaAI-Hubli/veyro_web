import Image from "next/image";
import Link from "next/link";
import { Play } from "lucide-react";
import { EmptyState, TimeAgo } from "@/components/ui";
import {
  formatFixedUtcDate,
  formatViews,
  getVideoChannel,
  type FeedVideo,
} from "@/features/videos";

export default function RelatedVideosList({
  videos,
}: {
  videos: FeedVideo[];
}) {
  return (
    <aside aria-label="More videos" className="min-w-0 space-y-3">
      <h2 className="text-base font-bold text-white">More videos</h2>

      {videos.length === 0 ? (
        <EmptyState
          title="No other videos yet"
          message="More public videos will appear here as creators publish them."
        />
      ) : (
        <div className="space-y-3">
          {videos.map((video) => {
            const channel = getVideoChannel(video);
            const channelName = channel?.channel_name ?? "VEYRO Creator";
            const channelHref = channel?.handle
              ? `/channel/${encodeURIComponent(channel.handle)}`
              : null;
            const hasPublishedDate = Boolean(
              formatFixedUtcDate(video.created_at),
            );

            return (
              <article
                key={video.id}
                className="group flex gap-3 rounded-control p-1.5 transition hover:bg-veyro-surface/60"
              >
                <Link
                  href={`/watch/${video.id}`}
                  aria-label={`Watch ${video.title}`}
                  className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-lg border border-white/[0.06] bg-veyro-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  {video.thumbnail_url ? (
                    <Image
                      src={video.thumbnail_url}
                      alt={`${video.title} thumbnail`}
                      fill
                      sizes="160px"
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
                </Link>

                <div className="min-w-0 flex-1">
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

                  <p className="mt-1 text-xs text-veyro-muted">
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
