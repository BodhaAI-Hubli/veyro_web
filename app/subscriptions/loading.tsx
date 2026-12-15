import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import { Skeleton, VideoGridSkeleton } from "@/components/ui";

export default function SubscriptionsLoading() {
  return (
    <main className="min-h-screen bg-veyro-bg pb-20 text-white lg:pb-8">
      <Header />

      <div className="flex">
        <Sidebar />

        <section className="min-w-0 flex-1">
          <div className="mx-auto max-w-container space-y-8 px-4 py-5 sm:px-6 lg:px-8">
            <div className="space-y-2">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
            <div className="flex gap-3 overflow-hidden">
              <Skeleton className="h-24 w-48 shrink-0 rounded-card" />
              <Skeleton className="h-24 w-48 shrink-0 rounded-card" />
              <Skeleton className="h-24 w-48 shrink-0 rounded-card" />
            </div>
            <VideoGridSkeleton />
          </div>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
