import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import { Skeleton, VideoGridSkeleton } from "@/components/ui";

export default function HistoryLoading() {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-20 text-white lg:pb-0">
      <Header />
      <div className="flex flex-1">
        <Sidebar />
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-container flex-1 space-y-6 px-4 py-5 sm:px-6 lg:px-8">
            <div className="space-y-2">
              <Skeleton className="h-8 w-44" />
              <Skeleton className="h-4 w-72" />
            </div>
            <Skeleton className="h-20 w-full rounded-card" />
            <VideoGridSkeleton count={6} />
          </div>
        </section>
      </div>
      <MobileBottomNav />
    </main>
  );
}
