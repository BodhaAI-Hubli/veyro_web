"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CREATOR_CATEGORIES, LAUNCH_CITY } from "@/config/hubli-dharwad";

const LOCAL_HOME_CATEGORIES = CREATOR_CATEGORIES.filter(
  (category) => category.slug !== "other",
).map((category) => category.label);

export function buildHomeCategories(
  districtName?: string | null,
  options?: { isSignedIn?: boolean },
): string[] {
  const chips: string[] = ["All"];
  if (options?.isSignedIn) {
    chips.push("Following");
  }
  const cleanDistrict = districtName?.trim();
  if (LAUNCH_CITY.multiDistrictEnabled && cleanDistrict) {
    chips.push(`Trending in ${cleanDistrict}`);
  }
  chips.push(...LOCAL_HOME_CATEGORIES);
  return chips;
}

type Props = {
  activeCategory: string;
  onCategoryChange: (category: string) => void;
  districtName?: string | null;
  isSignedIn?: boolean;
};

export default function CategoryFilter({
  activeCategory,
  onCategoryChange,
  districtName,
  isSignedIn = false,
}: Props) {
  const scrollRef = useRef<HTMLElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const categories = buildHomeCategories(districtName, { isSignedIn });

  const updateScrollButtons = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const frameId = requestAnimationFrame(updateScrollButtons);
    el.addEventListener("scroll", updateScrollButtons, { passive: true });
    window.addEventListener("resize", updateScrollButtons);

    return () => {
      cancelAnimationFrame(frameId);
      el.removeEventListener("scroll", updateScrollButtons);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [updateScrollButtons, districtName, categories.length]);

  function scrollStrip(direction: "left" | "right") {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === "right" ? 220 : -220,
      behavior: "smooth",
    });
  }

  return (
    <div className="relative flex min-w-0 flex-1 items-center overflow-hidden">
      {canScrollLeft && (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-veyro-bg via-veyro-bg/95 to-transparent pr-5">
          <button
            type="button"
            onClick={() => scrollStrip("left")}
            aria-label="Scroll categories left"
            className="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-pill border border-white/10 bg-veyro-surface text-white shadow-sm transition hover:border-white/25 hover:bg-veyro-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
        </div>
      )}

      <nav
        ref={scrollRef}
        aria-label="Video categories"
        className={`no-scrollbar flex min-w-0 flex-1 items-center gap-2 overflow-x-auto overflow-y-hidden py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          canScrollRight ? "pr-11" : "pr-1"
        } ${canScrollLeft ? "pl-11" : ""}`}
      >
        {categories.map((category) => {
          const active = category === activeCategory;

          return (
            <button
              key={category}
              type="button"
              onClick={() => onCategoryChange(category)}
              aria-pressed={active}
              className={`h-8 shrink-0 rounded-lg border px-3 text-sm font-medium whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                active
                  ? "border-transparent bg-veyro-coral font-semibold text-white"
                  : "border-white/[0.08] bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
              }`}
            >
              {category}
            </button>
          );
        })}
      </nav>

      {canScrollRight && (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-veyro-bg via-veyro-bg/95 to-transparent pl-6">
          <button
            type="button"
            onClick={() => scrollStrip("right")}
            aria-label="Scroll categories right"
            className="pointer-events-auto inline-flex h-8 w-8 items-center justify-center rounded-pill border border-white/10 bg-veyro-surface text-white shadow-sm transition hover:border-white/25 hover:bg-veyro-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
