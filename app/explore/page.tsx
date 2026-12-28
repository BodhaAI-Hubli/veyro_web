import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Compass, Search, Users } from "lucide-react";
import ExploreFilters from "@/components/explore/ExploreFilters";
import VideoCard from "@/components/home/VideoCard";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import SidebarSubscriptions from "@/components/layout/SidebarSubscriptions";
import SidebarWatchLaterCount from "@/components/layout/SidebarWatchLaterCount";
import { EmptyState, ErrorState } from "@/components/ui";
import {
  LAUNCH_CITY,
  getCreatorCategoryBySlug,
  getLocalAreaBySlug,
} from "@/config/hubli-dharwad";
import { getExploreVideos } from "@/features/videos/service";
import { ExploreSkeleton } from "./loading";

export const metadata: Metadata = {
  title: `Explore ${LAUNCH_CITY.nameEn} · VEYRO`,
  description: `Browse local videos by category and area across ${LAUNCH_CITY.nameEn}.`,
};

type ExploreSearchParams = Promise<{
  category?: string | string[];
  area?: string | string[];
  page?: string | string[];
}>;

function firstParam(raw?: string | string[]): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value?.trim() || null;
}

function buildPageHref(options: {
  categorySlug: string | null;
  areaSlug: string | null;
  page: number;
}): string {
  const params = new URLSearchParams();
  if (options.categorySlug) params.set("category", options.categorySlug);
  if (options.areaSlug) params.set("area", options.areaSlug);
  if (options.page > 1) params.set("page", String(options.page));
  const qs = params.toString();
  return qs ? `/explore?${qs}` : "/explore";
}

async function ExploreContent({
  searchParams,
}: {
  searchParams?: ExploreSearchParams;
}) {
  const resolved = searchParams ? await searchParams : undefined;
  const activeCategory = getCreatorCategoryBySlug(firstParam(resolved?.category));
  const activeArea = getLocalAreaBySlug(firstParam(resolved?.area));
  const rawPage = Number.parseInt(firstParam(resolved?.page) ?? "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const result = await getExploreVideos({
    categorySlug: activeCategory?.slug ?? null,
    areaSlug: activeArea?.slug ?? null,
    page,
    pageSize: 20,
  });

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-veyro-gold">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{LAUNCH_CITY.nameEn}</span>
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Explore local videos
            </h1>
            <p className="mt-1 text-sm text-veyro-muted">
              Browse by category, neighborhood, or nearby taluk across{" "}
              {LAUNCH_CITY.nameEn}.
            </p>
          </div>

          <form
            action="/"
            method="GET"
            role="search"
            className="flex w-full items-center gap-2 sm:w-auto"
          >
            <div className="flex min-w-0 flex-1 items-center rounded-pill border border-white/10 bg-veyro-surface px-3.5 sm:w-64">
              <Search
                size={15}
                className="shrink-0 text-veyro-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                name="search"
                placeholder="Search videos..."
                aria-label="Search videos"
                className="h-10 min-w-0 flex-1 bg-transparent px-2 text-xs text-white outline-none placeholder:text-veyro-muted"
              />
            </div>
          </form>
        </div>

        <ExploreFilters
          activeCategorySlug={activeCategory?.slug ?? null}
          activeAreaSlug={activeArea?.slug ?? null}
        />

        <Link
          href="/creators"
          className="group flex items-center justify-between gap-4 rounded-card border border-white/10 bg-veyro-surface px-4 py-3.5 transition hover:border-veyro-gold/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-pill bg-veyro-gold/15 text-veyro-gold">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white group-hover:text-veyro-coral">
                Meet {LAUNCH_CITY.nameEn} creators
              </p>
              <p className="truncate text-xs text-veyro-muted">
                Browse local channels by neighborhood and category.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-pill bg-veyro-surface-alt px-3 py-1.5 text-xs font-semibold text-white">
            <span>Directory</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </Link>
      </header>

      {result.areaUnavailable ? (
        <div className="rounded-card border border-veyro-gold/30 bg-veyro-surface p-6 text-center">
          <h2 className="text-base font-semibold text-white">
            Area filtering is not active yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-veyro-muted">
            Apply the latest database migration to enable filtering by{" "}
            {activeArea?.nameEn ?? "area"}.
          </p>
          <Link
            href={buildPageHref({
              categorySlug: activeCategory?.slug ?? null,
              areaSlug: null,
              page: 1,
            })}
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-pill bg-veyro-coral px-5 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Show all {LAUNCH_CITY.nameEn}
          </Link>
        </div>
      ) : result.loadError ? (
        <ErrorState
          title="Could not load Explore feed"
          message="There was a problem loading videos right now. Please try again."
        />
      ) : result.videos.length === 0 ? (
        <div className="space-y-4 text-center">
          <EmptyState
            title="No videos match these filters yet"
            message="Try switching back to All categories or All Hubli-Dharwad."
          />
          <Link
            href="/explore"
            className="inline-flex min-h-10 items-center justify-center rounded-pill bg-veyro-coral px-5 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Reset filters
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {result.videos.map((video, index) => (
              <VideoCard key={video.id} video={video} priority={index < 3} />
            ))}
          </div>

          {(page > 1 || result.hasMore) && (
            <div className="flex items-center justify-center gap-3 pt-4">
              {page > 1 && (
                <Link
                  href={buildPageHref({
                    categorySlug: activeCategory?.slug ?? null,
                    areaSlug: activeArea?.slug ?? null,
                    page: page - 1,
                  })}
                  className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>Previous</span>
                </Link>
              )}

              <span className="text-xs text-veyro-muted">Page {page}</span>

              {result.hasMore && (
                <Link
                  href={buildPageHref({
                    categorySlug: activeCategory?.slug ?? null,
                    areaSlug: activeArea?.slug ?? null,
                    page: page + 1,
                  })}
                  className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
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

export default function ExplorePage({
  searchParams,
}: {
  searchParams?: ExploreSearchParams;
}) {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-[calc(4rem+env(safe-area-inset-bottom))] text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar
          subscriptionsSlot={
            <Suspense fallback={null}>
              <SidebarSubscriptions />
            </Suspense>
          }
          watchLaterBadgeSlot={
            <Suspense fallback={null}>
              <SidebarWatchLaterCount />
            </Suspense>
          }
        />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="w-full flex-1 px-4 py-5 sm:px-6">
            <Suspense fallback={<ExploreSkeleton />}>
              <ExploreContent searchParams={searchParams} />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
