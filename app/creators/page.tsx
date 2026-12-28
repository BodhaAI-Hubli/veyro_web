import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Star, Users } from "lucide-react";
import CreatorCard from "@/components/creators/CreatorCard";
import CreatorsFilters from "@/components/creators/CreatorsFilters";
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
import { getCreatorsDirectory } from "@/features/channels/service";
import { CreatorsSkeleton } from "./loading";

export const metadata: Metadata = {
  title: `Creators in ${LAUNCH_CITY.nameEn} · VEYRO`,
  description: `Discover local video creators across ${LAUNCH_CITY.nameEn} by neighborhood and category.`,
};

type CreatorsSearchParams = Promise<{
  category?: string | string[];
  area?: string | string[];
}>;

function firstParam(raw?: string | string[]): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return value?.trim() || null;
}

async function CreatorsContent({
  searchParams,
}: {
  searchParams?: CreatorsSearchParams;
}) {
  const resolved = searchParams ? await searchParams : undefined;
  const activeCategory = getCreatorCategoryBySlug(
    firstParam(resolved?.category),
  );
  const activeArea = getLocalAreaBySlug(firstParam(resolved?.area));

  const result = await getCreatorsDirectory({
    categorySlug: activeCategory?.slug ?? null,
    areaSlug: activeArea?.slug ?? null,
  });

  const hasFilters = Boolean(activeCategory || activeArea);

  return (
    <div className="space-y-8">
      <header className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-veyro-gold">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{LAUNCH_CITY.nameEn}</span>
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Local creators
            </h1>
            <p className="mt-1 text-sm text-veyro-muted">
              Channels sharing stories, food, learning, and everyday life from{" "}
              {LAUNCH_CITY.nameEn}.
            </p>
          </div>

          <Link
            href="/explore"
            className="inline-flex min-h-10 items-center rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            Browse videos
          </Link>
        </div>

        <CreatorsFilters
          activeCategorySlug={activeCategory?.slug ?? null}
          activeAreaSlug={activeArea?.slug ?? null}
        />
      </header>

      {result.curationUnavailable && hasFilters ? (
        <div className="rounded-card border border-veyro-gold/30 bg-veyro-surface p-6 text-center">
          <h2 className="text-base font-semibold text-white">
            Creator area and category filters are not active yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs text-veyro-muted">
            Apply the latest database migration to filter creators by{" "}
            {activeArea?.nameEn ?? activeCategory?.label ?? "area or category"}.
          </p>
          <Link
            href="/creators"
            className="mt-4 inline-flex min-h-10 items-center justify-center rounded-pill bg-veyro-coral px-5 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Show all creators
          </Link>
        </div>
      ) : result.loadError ? (
        <ErrorState
          title="Could not load creators"
          message="There was a problem loading the creators directory right now. Please try again."
        />
      ) : (
        <>
          {result.curationUnavailable && (
            <div className="rounded-card border border-veyro-gold/30 bg-veyro-surface px-4 py-3 text-xs text-veyro-secondary">
              Local creator badges, areas, and featured slots will appear here
              once the latest database migration is applied.
            </div>
          )}

          {result.featured.length > 0 && (
            <section aria-labelledby="featured-creators-heading" className="space-y-4">
              <div className="flex items-center gap-2">
                <Star
                  className="h-4 w-4 text-veyro-gold"
                  aria-hidden="true"
                />
                <h2
                  id="featured-creators-heading"
                  className="text-lg font-bold tracking-tight text-white"
                >
                  Featured this week
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {result.featured.map((creator) => (
                  <CreatorCard
                    key={`featured-${creator.id}`}
                    creator={creator}
                    featured
                  />
                ))}
              </div>
            </section>
          )}

          <section aria-labelledby="all-creators-heading" className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2
                id="all-creators-heading"
                className="text-lg font-bold tracking-tight text-white"
              >
                {hasFilters ? "Matching creators" : "All creators"}
              </h2>
              {result.creators.length > 0 && (
                <p className="text-xs text-veyro-muted">
                  {result.creators.length}{" "}
                  {result.creators.length === 1 ? "channel" : "channels"}
                </p>
              )}
            </div>

            {result.creators.length === 0 ? (
              <div className="space-y-4 text-center">
                <EmptyState
                  title="No creators match these filters yet"
                  message="Try clearing your filters to view all creators in Hubli-Dharwad."
                />
                {hasFilters && (
                  <Link
                    href="/creators"
                    className="inline-flex min-h-10 items-center justify-center rounded-pill bg-veyro-coral px-5 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    Reset filters
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {result.creators.map((creator) => (
                  <CreatorCard key={creator.id} creator={creator} />
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

export default function CreatorsPage({
  searchParams,
}: {
  searchParams?: CreatorsSearchParams;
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
            <Suspense fallback={<CreatorsSkeleton />}>
              <CreatorsContent searchParams={searchParams} />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
