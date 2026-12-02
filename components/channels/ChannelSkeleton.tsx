import { Skeleton, VideoGridSkeleton } from "@/components/ui";

export default function ChannelSkeleton() {
  return (
    <div role="status" aria-label="Loading channel" className="space-y-6">
      <Skeleton rounded="lg" className="h-36 w-full sm:h-48 lg:h-56" />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <Skeleton rounded="full" className="h-16 w-16 shrink-0" />
        <div className="space-y-2">
          <Skeleton rounded="sm" className="h-6 w-48" />
          <Skeleton rounded="sm" className="h-4 w-32" />
          <Skeleton rounded="sm" className="h-3 w-64" />
        </div>
      </div>

      <VideoGridSkeleton count={8} />
    </div>
  );
}
