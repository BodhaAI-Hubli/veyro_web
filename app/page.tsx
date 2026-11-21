import { Suspense } from "react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import VideoGrid from "@/components/home/VideoGrid";
import type { FeedVideo } from "@/components/home/VideoCard";
import { publicSupabase } from "@/lib/supabase/public";

export const metadata = {
  title: "VEYRO — Watch, Create, Belong",
  description: "Discover videos and regional creators on VEYRO.",
};

function FeedLoading() {
  return (
    <div
      className="p-6 text-sm text-slate-400"
      role="status"
      aria-live="polite"
    >
      Loading VEYRO videos...
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="min-h-screen bg-[#0B0F19] pb-16 text-white lg:pb-0">
      <Header />

      <div className="flex">
        <Sidebar />

        <section className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1800px] px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<FeedLoading />}>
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
  const { data, error } = await publicSupabase
    .from("videos")
    .select("id, title, status, visibility")
    .limit(10);

  console.log("VEYRO public read test:", {
    error: error?.message ?? null,
    count: data?.length ?? 0,
    rows: data ?? [],
  });

  if (error) {
    console.error("VEYRO feed query failed:", error.message);
  }

  const videos = (data ?? []) as unknown as FeedVideo[];

  return <VideoGrid videos={videos} loadError={Boolean(error)} />;
}
