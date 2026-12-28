import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import type { Metadata } from "next";
import { Compass, MapPin } from "lucide-react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import SidebarSubscriptions from "@/components/layout/SidebarSubscriptions";
import SidebarWatchLaterCount from "@/components/layout/SidebarWatchLaterCount";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Footer from "@/components/layout/Footer";
import VideoCard from "@/components/home/VideoCard";
import RegionPickerBar from "@/components/local/RegionPickerBar";
import UseMyLocationButton from "@/components/local/UseMyLocationButton";
import { REGION_COOKIE_NAME, parseRegionCookie } from "@/components/local/region-cookie";
import { EmptyState, ErrorState, Skeleton, VideoGridSkeleton } from "@/components/ui";
import { getRegionBySlug, normalizeRegionInput } from "@/config/regions";
import { type LocalFeedTier } from "@/features/videos";
import { getLocalFeed } from "@/features/videos/service";

export const metadata: Metadata = {
  title: "Local Karnataka · VEYRO",
  description:
    "Discover videos from your Karnataka district, neighbouring districts, and across Karnataka on VEYRO.",
};

type LocalSearchParams = Promise<{
  region?: string | string[];
  page?: string | string[];
}>;

const TIER_BADGES: Record<LocalFeedTier, string> = {
  district: "In your district",
  neighbor: "Neighbouring district",
  karnataka: "Rest of Karnataka",
};

function LocalPageSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-32 w-full rounded-card" />
      <VideoGridSkeleton />
    </div>
  );
}

async function LocalFeedContent({
  searchParams,
}: {
  searchParams?: LocalSearchParams;
}) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const rawRegionParam = Array.isArray(resolvedParams?.region)
    ? resolvedParams.region[0]
    : resolvedParams?.region;
  const rawPageParam = Array.isArray(resolvedParams?.page)
    ? resolvedParams.page[0]
    : resolvedParams?.page;

  const parsedPage = Number.parseInt(rawPageParam ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const paramCheck = normalizeRegionInput(rawRegionParam);
  const paramRegion = paramCheck.ok ? paramCheck.region : null;

  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(REGION_COOKIE_NAME)?.value;
  const cookieRegion = cookieValue
    ? parseRegionCookie(`${REGION_COOKIE_NAME}=${encodeURIComponent(cookieValue)}`)
    : null;

  const activeRegion = paramRegion ?? cookieRegion;
  const activeDistrict = getRegionBySlug(activeRegion);

  if (!activeDistrict) {
    return (
      <div className="space-y-6">
        <header className="space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-veyro-gold">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hyper-local Karnataka</span>
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Local videos across Karnataka
          </h1>
          <p className="max-w-2xl text-sm text-veyro-muted">
            Select any of Karnataka&apos;s 31 districts below or detect your nearest district on-device to see local creators first.
          </p>
        </header>

        <RegionPickerBar selectedRegion={null} navigateOnSelect />

        <div className="rounded-card border border-white/[0.08] bg-veyro-surface p-6 text-center sm:p-8">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-veyro-gold/15 text-veyro-gold">
            <MapPin className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold text-white">
            Pick your district to start
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-veyro-muted">
            Once you choose a district, Veyro prioritizes videos from your district, then neighbouring districts, then the rest of Karnataka.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <UseMyLocationButton navigateToLocal />
          </div>
        </div>
      </div>
    );
  }

  const result = await getLocalFeed(activeDistrict.slug, { page, pageSize: 12 });

  const neighborNames = activeDistrict.neighbors
    .map((slug) => getRegionBySlug(slug)?.nameEn)
    .filter((name): name is string => Boolean(name));

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-veyro-gold">
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Hyper-local Karnataka</span>
        </p>
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            {activeDistrict.nameEn}
          </h1>
          <span className="text-base font-medium text-veyro-muted">
            {activeDistrict.nameKn}
          </span>
        </div>
        {neighborNames.length > 0 && (
          <p className="text-xs text-veyro-muted sm:text-sm">
            Nearby districts included: {neighborNames.join(", ")}
          </p>
        )}
      </header>

      <RegionPickerBar selectedRegion={activeDistrict.slug} navigateOnSelect />

      {result.videos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-pill border border-veyro-coral/35 bg-veyro-coral/15 px-3 py-1 font-medium text-veyro-coral">
            {activeDistrict.nameEn}: {result.tierCounts.district}
          </span>
          <span className="rounded-pill border border-veyro-gold/35 bg-veyro-gold/15 px-3 py-1 font-medium text-veyro-gold">
            Nearby districts: {result.tierCounts.neighbor}
          </span>
          <span className="rounded-pill border border-white/10 bg-veyro-surface px-3 py-1 font-medium text-veyro-secondary">
            Across Karnataka: {result.tierCounts.karnataka}
          </span>
        </div>
      )}

      {result.loadError && result.videos.length === 0 ? (
        <ErrorState
          title="Could not load local feed"
          message="Please try refreshing in a moment."
        />
      ) : result.videos.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            title={`No Karnataka district videos yet for ${activeDistrict.nameEn}`}
            message="Creators in your district haven't tagged public videos here yet. Be the first to upload from Studio or explore the main home feed."
          />
          <div className="flex justify-center">
            <Link
              href="/studio/upload"
              className="inline-flex h-10 items-center rounded-pill bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              Upload a local video
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {result.videos.map((video) => (
              <div key={video.id} className="space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={`rounded-pill px-2.5 py-0.5 font-medium ${
                      video.localTier === "district"
                        ? "bg-veyro-coral/15 text-veyro-coral"
                        : video.localTier === "neighbor"
                          ? "bg-veyro-gold/15 text-veyro-gold"
                          : "bg-white/10 text-veyro-secondary"
                    }`}
                  >
                    {TIER_BADGES[video.localTier]}
                  </span>
                </div>
                <VideoCard video={video} />
              </div>
            ))}
          </div>

          {(page > 1 || result.hasMore) && (
            <nav
              aria-label="Local feed pagination"
              className="flex items-center justify-between border-t border-white/[0.06] pt-5"
            >
              {page > 1 ? (
                <Link
                  href={`/local?region=${encodeURIComponent(activeDistrict.slug)}&page=${page - 1}`}
                  className="inline-flex h-9 items-center rounded-control border border-slate-700 bg-veyro-surface px-4 text-xs font-medium text-white transition hover:border-slate-500"
                >
                  Previous
                </Link>
              ) : (
                <span />
              )}

              <span className="text-xs text-veyro-muted">Page {page}</span>

              {result.hasMore ? (
                <Link
                  href={`/local?region=${encodeURIComponent(activeDistrict.slug)}&page=${page + 1}`}
                  className="inline-flex h-9 items-center rounded-control border border-slate-700 bg-veyro-surface px-4 text-xs font-medium text-white transition hover:border-slate-500"
                >
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}

export default function LocalPage({
  searchParams,
}: {
  searchParams?: LocalSearchParams;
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
          <div className="mx-auto w-full max-w-container flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<LocalPageSkeleton />}>
              <LocalFeedContent searchParams={searchParams} />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
