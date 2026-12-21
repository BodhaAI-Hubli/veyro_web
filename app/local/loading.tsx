import { Skeleton, VideoGridSkeleton } from "@/components/ui";

export default function LocalLoading() {
  return (
    <div className="mx-auto w-full max-w-container space-y-6 px-4 py-5 sm:px-6 lg:px-8">
      <Skeleton className="h-32 w-full rounded-card" />
      <VideoGridSkeleton />
    </div>
  );
}
