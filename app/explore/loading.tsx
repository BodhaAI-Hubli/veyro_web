import { Skeleton, VideoGridSkeleton } from "@/components/ui";

export function ExploreSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        <Skeleton className="h-9 w-24 shrink-0 rounded-lg" />
        <Skeleton className="h-9 w-28 shrink-0 rounded-lg" />
        <Skeleton className="h-9 w-24 shrink-0 rounded-lg" />
      </div>
      <VideoGridSkeleton count={6} />
    </div>
  );
}

export default function ExploreLoading() {
  return (
    <main className="min-h-screen bg-veyro-bg px-4 py-6 text-white sm:px-6">
      <ExploreSkeleton />
    </main>
  );
}
