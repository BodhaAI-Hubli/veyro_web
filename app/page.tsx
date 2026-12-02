import { Suspense } from "react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import VideoGrid from "@/components/home/VideoGrid";
import { VideoGridSkeleton } from "@/components/ui";
import { getPublicVideos } from "@/features/videos/service";

export const metadata = {
  title: "VEYRO — Watch, Create, Belong",
  description: "Discover videos and regional creators on VEYRO.",
};

export default function HomePage() {
  return (
    <main className="min-h-screen bg-veyro-bg pb-16 text-white lg:pb-0">
      <Header />

      <div className="flex">
        <Sidebar />

        <section className="min-w-0 flex-1">
          <div className="mx-auto max-w-container px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<VideoGridSkeleton />}>
              <HomeFeed />
            </Suspense>
          </div>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}

async function HomeFeed() {
  const { videos, loadError } = await getPublicVideos(10);

  return <VideoGrid videos={videos} loadError={loadError} />;
}
