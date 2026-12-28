import { Suspense } from "react";
import { cookies } from "next/headers";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import SidebarSubscriptions from "@/components/layout/SidebarSubscriptions";
import SidebarWatchLaterCount from "@/components/layout/SidebarWatchLaterCount";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Footer from "@/components/layout/Footer";
import {
  LANGUAGE_COOKIE_NAME,
  SUPPORTED_LANGUAGES,
  parseLanguageCookie,
} from "@/components/layout/language";
import {
  REGION_COOKIE_NAME,
  parseRegionCookie,
} from "@/components/local/region-cookie";
import NearYouHomeSection from "@/components/home/NearYouHomeSection";
import VideoGrid from "@/components/home/VideoGrid";
import { Skeleton, VideoGridSkeleton } from "@/components/ui";
import { LAUNCH_CITY } from "@/config/hubli-dharwad";
import { getRegionBySlug } from "@/config/regions";
import { getViewerSubscriptionSummary } from "@/features/channels/subscriptions";
import { buildForYouFeed, normalizeSearchQuery } from "@/features/videos";
import {
  getLatestPublicVideos,
  getPublicShortsShelf,
  getRegionAndLanguageCandidateVideos,
  getSubscribedChannelRecentVideos,
  getThirtyDaysCutoffIso,
  getTrendingInRegionVideos,
  searchVideos,
} from "@/features/videos/service";

export const metadata = {
  title: "VEYRO — Watch, Create, Belong",
  description: "Discover videos and regional creators on VEYRO.",
};

type HomeSearchParams = Promise<{
  search?: string | string[];
}>;

export default function HomePage({
  searchParams,
}: {
  searchParams?: HomeSearchParams;
}) {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-[calc(4rem+env(safe-area-inset-bottom))] text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar
          defaultCollapsed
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
          <div className="w-full flex-1 px-4 py-4 sm:px-6">
            <Suspense fallback={<VideoGridSkeleton count={9} />}>
              <HomeFeed searchParams={searchParams} />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}

async function HomeFeed({
  searchParams,
}: {
  searchParams?: HomeSearchParams;
}) {
  const resolved = searchParams ? await searchParams : {};
  const rawSearch = Array.isArray(resolved.search)
    ? (resolved.search[0] ?? "")
    : (resolved.search ?? "");
  const searchQuery = normalizeSearchQuery(rawSearch);

  if (searchQuery) {
    const { videos, loadError } = await searchVideos(searchQuery, { limit: 24 });
    return (
      <VideoGrid
        videos={videos}
        loadError={loadError}
        searchQuery={searchQuery}
      />
    );
  }

  const cookieStore = await cookies();
  const rawRegionCookie = cookieStore.get(REGION_COOKIE_NAME)?.value;
  const regionSlug = rawRegionCookie
    ? parseRegionCookie(
        `${REGION_COOKIE_NAME}=${encodeURIComponent(rawRegionCookie)}`,
      )
    : null;
  const district = getRegionBySlug(regionSlug);

  const rawLanguageCookie = cookieStore.get(LANGUAGE_COOKIE_NAME)?.value;
  const languageCode = rawLanguageCookie
    ? parseLanguageCookie(
        `${LANGUAGE_COOKIE_NAME}=${encodeURIComponent(rawLanguageCookie)}`,
      )
    : null;
  const languageLabel = languageCode
    ? (SUPPORTED_LANGUAGES.find((item) => item.code === languageCode)?.label ??
      null)
    : null;

  // Compute day-aligned 30-day cutoff inside a cached helper when needed so
  // Cache Components and Partial Prefetching never read uncached Date.now().
  const thirtyDaysAgoIso = district ? await getThirtyDaysCutoffIso() : null;

  const [
    latestPage,
    shortsResult,
    subscriptionSummary,
    trendingResult,
    regionalLanguageCandidates,
  ] = await Promise.all([
    getLatestPublicVideos({ page: 1, pageSize: 20 }),
    getPublicShortsShelf(8),
    getViewerSubscriptionSummary(5),
    district && thirtyDaysAgoIso
      ? getTrendingInRegionVideos(district.slug, thirtyDaysAgoIso, 12)
      : Promise.resolve(null),
    district || languageLabel
      ? getRegionAndLanguageCandidateVideos(
          district?.slug ?? null,
          languageLabel,
          20,
        )
      : Promise.resolve([]),
  ]);

  const subscribedVideos =
    subscriptionSummary.allChannelIds.length > 0
      ? await getSubscribedChannelRecentVideos(
          subscriptionSummary.allChannelIds,
          20,
        )
      : [];

  const recommendedVideos = buildForYouFeed({
    subscribedVideos,
    regionalVideos: regionalLanguageCandidates,
    fallbackVideos: latestPage.videos,
    subscribedChannelIds: subscriptionSummary.allChannelIds,
    preferredRegion: district?.slug ?? null,
    preferredLanguage: languageLabel,
    limit: 20,
  });

  const recommendedSubtitle =
    subscriptionSummary.isSignedIn &&
    subscriptionSummary.allChannelIds.length > 0
      ? "Recent uploads from channels you follow and local creators"
      : LAUNCH_CITY.multiDistrictEnabled && district
        ? `Recent uploads picked by ${district.nameEn}, language, and freshness`
        : `Recent videos from creators across ${LAUNCH_CITY.nameEn}`;

  return (
    <VideoGrid
      videos={recommendedVideos}
      followingVideos={subscribedVideos}
      isSignedIn={subscriptionSummary.isSignedIn}
      latestVideos={latestPage.videos}
      latestHasMore={latestPage.hasMore}
      trendingVideos={trendingResult?.videos ?? []}
      trendingUsedFallback={trendingResult?.usedFallback ?? false}
      trendingLoadError={trendingResult?.loadError ?? false}
      shorts={shortsResult.videos}
      nearYouSlot={
        LAUNCH_CITY.multiDistrictEnabled ? (
          <Suspense
            fallback={<Skeleton className="mb-8 h-48 w-full rounded-card" />}
          >
            <NearYouHomeSection searchParams={searchParams} />
          </Suspense>
        ) : undefined
      }
      recommendedSubtitle={recommendedSubtitle}
      loadError={latestPage.loadError}
      searchQuery=""
      initialRegionSlug={district?.slug ?? null}
    />
  );
}
