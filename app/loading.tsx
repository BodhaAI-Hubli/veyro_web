import { Skeleton, VideoGridSkeleton } from "@/components/ui";

export default function HomeLoading() {
  return (
    <main className="min-h-screen bg-veyro-bg pb-16 text-white lg:pb-0">
      <div className="h-header border-b border-slate-800 bg-veyro-bg/95 px-5" />
      <div className="mx-auto max-w-container px-4 py-5 sm:px-6 lg:px-8">
        <div className="mb-6 flex gap-2 overflow-hidden">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} rounded="full" className="h-9 w-24 shrink-0" />
          ))}
        </div>
        <VideoGridSkeleton />
      </div>
    </main>
  );
}
