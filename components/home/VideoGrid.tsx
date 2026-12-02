"use client";

import { useMemo, useState } from "react";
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
};

export default function VideoGrid({ videos, loadError = false }: Props) {
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<VideoSortOption>("latest");

  const filteredVideos = useMemo(
    () => filterAndSortVideos(videos, category, sort),
    [videos, category, sort],
  );

  const resetFilters = () => {
    setCategory("All");
    setSort("latest");
  };

  return (
    <section id="video-discovery" className="scroll-mt-6">
      <div className="sticky top-0 z-20 -mx-4 mb-5 border-b border-white/[0.06] bg-veyro-bg/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <CategoryFilter
          activeCategory={category}
          onCategoryChange={setCategory}
        />
      </div>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white">
            {category === "All" ? "Explore videos" : category}
          </h2>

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
          onReset={resetFilters}
          title="No videos found"
          message="Try another category. New videos will appear here when creators publish them."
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
