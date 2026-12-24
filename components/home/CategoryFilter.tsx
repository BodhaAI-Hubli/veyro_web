"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const BASE_CATEGORIES = [
  "All",
  "Kannada Hub",
  "AgriTech",
  "Local Events",
  "D2C Startups",
  "Tech",
  "Music",
  "Live",
  "Cinematography",
] as const;

type Props = {
  activeCategory: string;
  onCategoryChange: (category: string) => void;
  districtName?: string | null;
};

export default function CategoryFilter({
  activeCategory,
  onCategoryChange,
  districtName,
}: Props) {
  const scrollRef = useRef<HTMLElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const trendingLabel = districtName
    ? `Trending in ${districtName}`
    : "Trending nearby";

  const categories = [
    BASE_CATEGORIES[0],
    trendingLabel,
    ...BASE_CATEGORIES.slice(1),
  ];

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    queueMicrotask(updateScrollButtons);
    el.addEventListener("scroll", updateScrollButtons, { passive: true });
    window.addEventListener("resize", updateScrollButtons);

    return () => {
      el.removeEventListener("scroll", updateScrollButtons);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [updateScrollButtons, districtName]);

  function scrollStrip(direction: "left" | "right") {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === "right" ? 200 : -200,
      behavior: "smooth",
    });
  }

  return (
    <div className="relative flex min-w-0 flex-1 items-center">
      {canScrollLeft && (
        <div className="absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-[#0B0F19] via-[#0B0F19]/90 to-transparent pr-4">
          <button
            type="button"
            onClick={() => scrollStrip("left")}
            aria-label="Scroll categories left"
            className="flex h-7 w-7 items-center justify-center rounded-pill border border-white/10 bg-[#1E293B] text-white transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757]"
          >
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      <nav
        ref={scrollRef}
        aria-label="Video categories"
        className={`flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          canScrollRight ? "pr-10" : "pr-2"
        } ${canScrollLeft ? "pl-9" : ""}`}
      >
        {categories.map((category) => {
          const active = category === activeCategory;

          return (
            <button
              key={category}
              type="button"
              onClick={() => onCategoryChange(category)}
              aria-pressed={active}
              className={`shrink-0 rounded-pill border px-4 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757] ${
                active
                  ? "border-transparent bg-[#FF4757] font-semibold text-white"
                  : "border-white/[0.08] bg-[#1E293B] text-[#CBD5E1] hover:border-white/25 hover:text-white"
              }`}
            >
              {category}
            </button>
          );
        })}
      </nav>

      {/* Subtle scroll fade & right chevron so overflowing pills never clip harshly */}
      <div
        aria-hidden={!canScrollRight}
        className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-[#0B0F19] via-[#0B0F19]/85 to-transparent pl-6"
      >
        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollStrip("right")}
            aria-label="Scroll categories right"
            className="pointer-events-auto flex h-7 w-7 items-center justify-center rounded-pill border border-white/10 bg-[#1E293B] text-white transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757]"
          >
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
