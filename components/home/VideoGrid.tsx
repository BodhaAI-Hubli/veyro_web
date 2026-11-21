"use client";

import { useMemo, useState } from "react";
import { Clock3, Eye } from "lucide-react";
import CategoryFilter from "@/components/home/CategoryFilter";
import EmptyState from "@/components/home/EmptyState";
import VideoCard, { type FeedVideo } from "@/components/home/VideoCard";

type Props = {
  videos: FeedVideo[];
  loadError?: boolean;
};

function matchesCategory(video: FeedVideo, category: string) {
  if (category === "All") return true;

  const categoryText = (video.category ?? "").toLowerCase();
  const languageText = (video.language ?? "").toLowerCase();
  const tagsText = (video.tags ?? []).join(" ").toLowerCase();

  if (category === "Kannada Hub") {
    return (
      languageText.includes("kannada") ||
      categoryText.includes("kannada") ||
      tagsText.includes("kannada")
    );
  }

  if (category === "Hindi") {
    return (
      languageText.includes("hindi") ||
      categoryText.includes("hindi") ||
      tagsText.includes("hindi")
    );
  }

  const term = category.toLowerCase();

  return categoryText.includes(term) || tagsText.includes(term);
}

export default function VideoGrid({ videos, loadError = false }: Props) {
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState<"latest" | "popular">("latest");

  const filteredVideos = useMemo(() => {
    const results = videos.filter((video) => matchesCategory(video, category));

    results.sort((a, b) => {
      if (sort === "popular") {
        return (b.view_count ?? 0) - (a.view_count ?? 0);
      }

      return (
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });

    return results;
  }, [videos, category, sort]);

  const resetFilters = () => {
    setCategory("All");
    setSort("latest");
  };

  return (
    <section id="video-discovery" className="scroll-mt-6">
      <div className="sticky top-0 z-20 -mx-4 mb-5 border-b border-white/[0.06] bg-[#0B0F19]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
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

          <p className="mt-1 text-xs text-[#94A3B8]">
            {filteredVideos.length}{" "}
            {filteredVideos.length === 1 ? "video" : "videos"}
          </p>
        </div>

        <div className="flex items-center gap-1 text-xs">
          <Clock3 size={15} className="mr-1 text-[#94A3B8]" />

          <button
            type="button"
            onClick={() => setSort("latest")}
            aria-pressed={sort === "latest"}
            className={`rounded-lg px-3 py-2 transition ${
              sort === "latest"
                ? "bg-[#1E293B] text-white"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            Latest
          </button>

          <button
            type="button"
            onClick={() => setSort("popular")}
            aria-pressed={sort === "popular"}
            className={`flex items-center gap-1 rounded-lg px-3 py-2 transition ${
              sort === "popular"
                ? "bg-[#1E293B] text-white"
                : "text-[#94A3B8] hover:text-white"
            }`}
          >
            <Eye size={14} />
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
