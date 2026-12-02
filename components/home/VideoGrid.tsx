"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3, Eye } from "lucide-react";
import CategoryFilter from "@/components/home/CategoryFilter";
import EmptyState from "@/components/home/EmptyState";
import VideoCard from "@/components/home/VideoCard";
import {
  filterAndSortVideos,
  type FeedVideo,
  type VideoSortOption,
} from "@/features/videos";

type Props = {
  videos: FeedVideo[];
  loadError?: boolean;
  searchQuery?: string;
};

export default function VideoGrid({
  videos,
  loadError = false,
  searchQuery = "",
}: Props) {
  const router = useRouter();
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<VideoSortOption>("latest");

  const filteredVideos = useMemo(
    () => filterAndSortVideos(videos, category, sort),
    [videos, category, sort],
  );

  const resetFilters = () => {
    setCategory("All");
    setSort("latest");

    if (searchQuery) {
      router.push("/");
    }
  };

  const heading = searchQuery
    ? `Results for "${searchQuery}"`
    : category === "All"
      ? "Explore videos"
      : category;

  return (
    <section id="video-discovery" className="scroll-mt-20">
      <div className="sticky top-16 z-20 -mx-4 mb-6 border-b border-white/[0.06] bg-veyro-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <CategoryFilter
          activeCategory={category}
          onCategoryChange={setCategory}
        />
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">{heading}</h1>

          <p className="mt-1 text-xs text-veyro-muted">
            {filteredVideos.length}{" "}
            {filteredVideos.length === 1 ? "video" : "videos"}
          </p>
        </div>

        <div className="flex items-center gap-1 text-xs">
          <Clock3
            size={15}
            className="mr-1 text-veyro-muted"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={() => setSort("latest")}
            aria-pressed={sort === "latest"}
            className={`rounded-lg px-3 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
              sort === "latest"
                ? "bg-veyro-surface text-white"
                : "text-veyro-muted hover:text-white"
            }`}
          >
            Latest
          </button>

          <button
            type="button"
            onClick={() => setSort("popular")}
            aria-pressed={sort === "popular"}
            className={`flex items-center gap-1 rounded-lg px-3 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
              sort === "popular"
                ? "bg-veyro-surface text-white"
                : "text-veyro-muted hover:text-white"
            }`}
          >
            <Eye size={14} aria-hidden="true" />
            Popular
          </button>
        </div>
      </div>

      {loadError ? (
        <EmptyState
          title="Unable to load videos"
          message="The video feed could not be loaded. Please try again later."
        />
      ) : filteredVideos.length === 0 ? (
        <EmptyState
          onReset={
            searchQuery || category !== "All" || sort !== "latest"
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
        <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
          {filteredVideos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </section>
  );
}
