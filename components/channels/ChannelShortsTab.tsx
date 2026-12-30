import Image from "next/image";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Clapperboard } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/ui";
import type { ChannelTabVideosResult } from "@/features/channels/types";
import { formatDurationBadge, formatViews } from "@/features/videos";

function buildShortsHref(handle: string, page: number): string {
  const params = new URLSearchParams();
  params.set("tab", "shorts");
  if (page > 1) params.set("page", String(page));
  return `/channel/${encodeURIComponent(handle)}?${params.toString()}`;
}

export default function ChannelShortsTab({
  handle,
  channelName,
  result,
}: {
  handle: string;
  channelName: string;
  result: ChannelTabVideosResult;
}) {
  if (result.loadError) {
    return (
      <ErrorState
        title="Unable to load Shorts"
        message="Could not load Shorts for this channel right now."
      />
    );
  }

  if (result.videos.length === 0) {
    return (
      <EmptyState
        icon={
          <Clapperboard
            size={24}
            className="text-veyro-muted"
            aria-hidden="true"
          />
        }
        title="No Shorts yet"
        message={`${channelName} hasn't published any Shorts yet.`}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {result.videos.map((video) => {
          const duration = formatDurationBadge(video.duration_seconds);
          return (
            <Link
              key={video.id}
              href={`/shorts/${video.id}`}
              className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <div className="relative aspect-[9/16] w-full overflow-hidden rounded-control bg-veyro-surface">
                {video.thumbnail_url ? (
                  <Image
                    src={video.thumbnail_url}
                    alt={video.title}
                    fill
                    sizes="(max-width: 640px) 48vw, 220px"
                    unoptimized
                    className="object-cover transition duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-veyro-muted">
                    <Clapperboard className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}
                {duration && (
                  <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
                    {duration}
                  </span>
                )}
              </div>
              <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-veyro-coral">
                {video.title}
              </h3>
              <p className="mt-0.5 text-xs text-veyro-muted">
                {formatViews(video.view_count)}
              </p>
            </Link>
          );
        })}
      </div>

      {(result.page > 1 || result.hasMore) && (
        <div className="flex items-center justify-center gap-3 pt-2">
          {result.page > 1 && (
            <Link
              href={buildShortsHref(handle, result.page - 1)}
              className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white hover:border-white/25"
            >
              <ChevronLeft size={14} aria-hidden="true" />
              <span>Previous</span>
            </Link>
          )}
          <span className="text-xs text-veyro-muted">Page {result.page}</span>
          {result.hasMore && (
            <Link
              href={buildShortsHref(handle, result.page + 1)}
              className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white hover:border-white/25"
            >
              <span>Next</span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
