import { Suspense } from "react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Footer from "@/components/layout/Footer";
import NearYouHomeSection from "@/components/home/NearYouHomeSection";
import ShortsShelf from "@/components/home/ShortsShelf";
import VideoGrid from "@/components/home/VideoGrid";
import { Skeleton, VideoGridSkeleton } from "@/components/ui";
import { normalizeSearchQuery } from "@/features/videos";
import {
  getPublicShortsShelf,
  getPublicVideos,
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
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-16 text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-container flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<Skeleton className="mb-6 h-20 w-full rounded-card" />}>
              <NearYouHomeSection searchParams={searchParams} />
            </Suspense>

            <Suspense fallback={<VideoGridSkeleton />}>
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

  const [{ videos, loadError }, shortsResult] = await Promise.all([
    getPublicVideos(12),
    getPublicShortsShelf(8),
  ]);

  return (
    <>
      <ShortsShelf shorts={shortsResult.videos} />
      <VideoGrid
        videos={videos}
        loadError={loadError}
        searchQuery=""
      />
    </>
  );
}
