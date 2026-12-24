"use client";

import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import CategoryFilter from "@/components/home/CategoryFilter";
import EmptyState from "@/components/home/EmptyState";
import ShortsShelf from "@/components/home/ShortsShelf";
import VideoCard from "@/components/home/VideoCard";
import {
  REGION_CHANGE_EVENT,
  parseRegionCookie,
} from "@/components/local/region-cookie";
import { getRegionBySlug } from "@/config/regions";
import {
  filterAndSortVideos,
  type FeedVideo,
  type VideoSortOption,
} from "@/features/videos";

type Props = {
  videos: FeedVideo[];
  shorts?: FeedVideo[];
  nearYouSlot?: ReactNode;
  loadError?: boolean;
  searchQuery?: string;
};

function subscribeRegion(onStoreChange: () => void) {
  window.addEventListener(REGION_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener(REGION_CHANGE_EVENT, onStoreChange);
  };
}

function getClientRegionSnapshot(): string | null {
  return parseRegionCookie(document.cookie);
}

function getServerRegionSnapshot(): string | null {
  return null;
}

export default function VideoGrid({
  videos,
  shorts = [],
  nearYouSlot,
  loadError = false,
  searchQuery = "",
}: Props) {
  const router = useRouter();
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<VideoSortOption>("popular");

  const viewerRegionSlug = useSyncExternalStore(
    subscribeRegion,
    getClientRegionSnapshot,
    getServerRegionSnapshot,
  );
  const viewerDistrict = getRegionBySlug(viewerRegionSlug);

  const filteredVideos = useMemo(() => {
    if (
      category.startsWith("Trending in ") ||
      category === "Trending nearby"
    ) {
      const localMatches = viewerRegionSlug
        ? videos.filter((video) => video.region === viewerRegionSlug)
        : videos.filter((video) => Boolean(video.region));
      const pool = localMatches.length > 0 ? localMatches : videos;
      return filterAndSortVideos(pool, "All", sort);
    }

    if (category === "Local Events") {
      const matches = videos.filter((video) => {
        const cat = (video.category ?? "").toLowerCase();
        const tags = (video.tags ?? []).join(" ").toLowerCase();
        return (
          cat.includes("event") ||
          cat.includes("local") ||
          tags.includes("event") ||
          tags.includes("local") ||
          Boolean(video.region)
        );
      });
      return filterAndSortVideos(matches, "All", sort);
    }

    if (category === "Tech") {
      const matches = videos.filter((video) => {
        const cat = (video.category ?? "").toLowerCase();
        const tags = (video.tags ?? []).join(" ").toLowerCase();
        return cat.includes("tech") || tags.includes("tech");
      });
      return filterAndSortVideos(matches, "All", sort);
    }

    if (category === "Music" || category === "Live" || category === "Cinematography") {
      const term = category.toLowerCase();
      const matches = videos.filter((video) => {
        const cat = (video.category ?? "").toLowerCase();
        const tags = (video.tags ?? []).join(" ").toLowerCase();
        return cat.includes(term) || tags.includes(term);
      });
      return filterAndSortVideos(matches, "All", sort);
    }

    return filterAndSortVideos(videos, category, sort);
  }, [videos, category, sort, viewerRegionSlug]);

  const resetFilters = () => {
    setCategory("All");
    setSort("popular");

    if (searchQuery) {
      router.push("/");
    }
  };

  const heading = searchQuery
    ? `Results for "${searchQuery}"`
    : category === "All"
      ? "Recommended for you"
      : category;

  const showInlineShortsShelf =
    !searchQuery && category === "All" && shorts.length > 0;
  // Place Veyro Shorts right after the first two rows of videos on Home
  const topBatchSize = viewerDistrict ? 3 : 6;
  const firstRows = showInlineShortsShelf
    ? filteredVideos.slice(0, topBatchSize)
    : filteredVideos;
  const remainingRows = showInlineShortsShelf
    ? filteredVideos.slice(topBatchSize)
    : [];

  return (
    <section id="video-discovery" className="scroll-mt-20">
      <div className="sticky top-16 z-20 -mx-4 mb-6 border-b border-white/[0.06] bg-[#0B0F19]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CategoryFilter
            activeCategory={category}
            onCategoryChange={setCategory}
            districtName={viewerDistrict?.nameEn ?? null}
          />

          <div
            role="group"
            aria-label="Feed mode"
            className="inline-flex shrink-0 items-center rounded-pill border border-white/10 bg-[#1E293B] p-0.5 text-xs"
          >
            <button
              type="button"
              onClick={() => setSort("popular")}
              aria-pressed={sort === "popular"}
              className={`rounded-pill px-3 py-1.5 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757] ${
                sort === "popular"
                  ? "bg-[#0B0F19] font-semibold text-white"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              For You
            </button>

            <span aria-hidden="true" className="px-0.5 text-white/15">
              |
            </span>

            <button
              type="button"
              onClick={() => setSort("latest")}
              aria-pressed={sort === "latest"}
              className={`rounded-pill px-3 py-1.5 font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757] ${
                sort === "latest"
                  ? "bg-[#0B0F19] font-semibold text-white"
                  : "text-[#94A3B8] hover:text-white"
              }`}
            >
              Latest
            </button>
          </div>
        </div>
      </div>

      {!searchQuery && category === "All" && nearYouSlot}

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-white sm:text-xl">
              {heading}
            </h1>
            {!searchQuery && !viewerDistrict && category === "All" && (
              <span className="rounded-md border border-[#FFA502]/30 bg-[#FFA502]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FFA502]">
                LOCAL
              </span>
            )}
          </div>
          {!searchQuery && category === "All" && (
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Long-form deep dives, tech, and creator mixes
            </p>
          )}
        </div>

        <p className="text-xs text-[#94A3B8]">
          {filteredVideos.length}{" "}
          {filteredVideos.length === 1 ? "video" : "videos"} total
        </p>
      </div>

      {loadError ? (
        <EmptyState
          title="Unable to load videos"
          message="The video feed could not be loaded. Please try again later."
        />
      ) : filteredVideos.length === 0 ? (
        <EmptyState
          onReset={
            searchQuery || category !== "All" || sort !== "popular"
              ? resetFilters
              : undefined
          }
          title={
            searchQuery
              ? `No results for "${searchQuery}"`
              : "No videos found"
          }
          message={
            searchQuery
              ? "Try a different search term or clear your filters."
              : "New videos will appear here when creators publish them."
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {firstRows.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>

          {showInlineShortsShelf && <ShortsShelf shorts={shorts} />}

          {remainingRows.length > 0 && (
            <div className="mt-8 grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {remainingRows.map((video) => (
                <VideoCard key={video.id} video={video} />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
