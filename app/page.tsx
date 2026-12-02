import { Suspense } from "react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import VideoGrid from "@/components/home/VideoGrid";
import { VideoGridSkeleton } from "@/components/ui";
import { normalizeSearchQuery } from "@/features/videos";
import { getPublicVideos, searchVideos } from "@/features/videos/service";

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
    <main className="min-h-screen bg-veyro-bg pb-16 text-white lg:pb-0">
      <Header />

      <div className="flex">
        <Sidebar />

        <section className="min-w-0 flex-1">
          <div className="mx-auto max-w-container px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<VideoGridSkeleton />}>
              <HomeFeed searchParams={searchParams} />
            </Suspense>
          </div>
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

  const { videos, loadError } = searchQuery
    ? await searchVideos(searchQuery, { limit: 24 })
    : await getPublicVideos(12);

  return (
    <VideoGrid
      videos={videos}
      loadError={loadError}
      searchQuery={searchQuery}
    />
  );
}
