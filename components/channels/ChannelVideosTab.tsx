import Link from "next/link";
import { ChevronLeft, ChevronRight, Search, Video } from "lucide-react";
import VideoCard from "@/components/home/VideoCard";
import { EmptyState, ErrorState } from "@/components/ui";
import type {
  ChannelTabVideosResult,
  ChannelVideoSort,
} from "@/features/channels/types";

const SORT_OPTIONS: ReadonlyArray<{ id: ChannelVideoSort; label: string }> = [
  { id: "latest", label: "Latest" },
  { id: "popular", label: "Popular" },
  { id: "oldest", label: "Oldest" },
];

function buildVideosHref(options: {
  handle: string;
  sort: ChannelVideoSort;
  search: string;
  page: number;
}): string {
  const params = new URLSearchParams();
  params.set("tab", "videos");
  if (options.sort !== "latest") params.set("sort", options.sort);
  if (options.search) params.set("q", options.search);
  if (options.page > 1) params.set("page", String(options.page));
  return `/channel/${encodeURIComponent(options.handle)}?${params.toString()}`;
}

export default function ChannelVideosTab({
  handle,
  channelName,
  sort,
  search,
  result,
}: {
  handle: string;
  channelName: string;
  sort: ChannelVideoSort;
  search: string;
  result: ChannelTabVideosResult;
}) {
  return (
    <div className="space-y-6">
      {/* Sort chips + channel-scoped search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Sort channel videos"
          className="flex flex-wrap items-center gap-2"
        >
          {SORT_OPTIONS.map((option) => {
            const active = sort === option.id;
            return (
              <Link
                key={option.id}
                href={buildVideosHref({
                  handle,
                  sort: option.id,
                  search,
                  page: 1,
                })}
                aria-current={active ? "true" : undefined}
                className={`inline-flex min-h-9 items-center rounded-lg border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                  active
                    ? "border-transparent bg-veyro-coral text-white"
                    : "border-white/10 bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
                }`}
              >
                {option.label}
              </Link>
            );
          })}
        </div>

        <form
          action={`/channel/${encodeURIComponent(handle)}`}
          method="GET"
          role="search"
          className="flex w-full items-center gap-2 sm:w-64"
        >
          <input type="hidden" name="tab" value="videos" />
          {sort !== "latest" && (
            <input type="hidden" name="sort" value={sort} />
          )}
          <div className="flex min-w-0 flex-1 items-center rounded-pill border border-white/10 bg-veyro-surface px-3">
            <Search
              size={14}
              className="shrink-0 text-veyro-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              defaultValue={search}
              placeholder={`Search ${channelName}`}
              aria-label={`Search videos on ${channelName}`}
              className="h-9 min-w-0 flex-1 bg-transparent px-2 text-xs text-white outline-none placeholder:text-veyro-muted"
            />
          </div>
        </form>
      </div>

      {result.loadError ? (
        <ErrorState
          title="Unable to load videos"
          message="Could not load videos for this channel right now."
        />
      ) : result.videos.length === 0 ? (
        <div className="space-y-4 text-center">
          <EmptyState
            icon={<Video size={24} className="text-veyro-muted" aria-hidden="true" />}
            title={search ? "No matching videos" : "No videos yet"}
            message={
              search
                ? `No videos on ${channelName} matched "${search}".`
                : `${channelName} hasn't published any public videos yet.`
            }
          />
          {search && (
            <Link
              href={buildVideosHref({ handle, sort, search: "", page: 1 })}
              className="inline-flex min-h-10 items-center justify-center rounded-pill bg-veyro-coral px-5 text-xs font-semibold text-white transition hover:brightness-110"
            >
              Clear search
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {result.videos.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>

          {(result.page > 1 || result.hasMore) && (
            <div className="flex items-center justify-center gap-3 pt-4">
              {result.page > 1 && (
                <Link
                  href={buildVideosHref({
                    handle,
                    sort,
                    search,
                    page: result.page - 1,
                  })}
                  className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white hover:border-white/25"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>Previous</span>
                </Link>
              )}

              <span className="text-xs text-veyro-muted">
                Page {result.page}
              </span>

              {result.hasMore && (
                <Link
                  href={buildVideosHref({
                    handle,
                    sort,
                    search,
                    page: result.page + 1,
                  })}
                  className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white hover:border-white/25"
                >
                  <span>Next</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
