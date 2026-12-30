import { Skeleton, VideoGridSkeleton } from "@/components/ui";

export default function ChannelSkeleton() {
  return (
    <div role="status" aria-label="Loading channel" className="space-y-6">
      <Skeleton rounded="lg" className="h-32 w-full sm:h-44 lg:h-52" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Skeleton rounded="full" className="h-16 w-16 shrink-0" />
        <div className="space-y-2">
          <Skeleton rounded="sm" className="h-6 w-48" />
          <Skeleton rounded="sm" className="h-4 w-36" />
          <Skeleton rounded="sm" className="h-3 w-64 max-w-full" />
        </div>
      </div>

      <div className="flex gap-3 border-b border-white/[0.08] pb-3">
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-7 w-16" />
        <Skeleton className="h-7 w-16" />
      </div>

      <VideoGridSkeleton count={6} />
    </div>
  );
}
