import { Skeleton } from "@/components/ui";

export default function WatchSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading video"
      className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_336px] lg:items-start xl:grid-cols-[minmax(0,1fr)_384px] 2xl:grid-cols-[minmax(0,1fr)_402px]"
    >
      <div className="@container space-y-3">
        <Skeleton rounded="md" className="aspect-video w-full" />
        <Skeleton rounded="lg" className="h-20 w-full" />
        <div className="flex flex-col gap-3 @[640px]:flex-row @[640px]:items-center @[640px]:justify-between">
          <div className="flex items-center justify-between gap-3 @[640px]:justify-start">
            <div className="flex items-center gap-3">
              <Skeleton rounded="full" className="h-10 w-10" />
              <div className="space-y-2">
                <Skeleton rounded="sm" className="h-4 w-36" />
                <Skeleton rounded="sm" className="h-3 w-24" />
              </div>
            </div>
            <Skeleton rounded="full" className="h-10 w-28" />
          </div>
          <div className="flex items-center gap-2">
            <Skeleton rounded="full" className="h-10 w-20" />
            <Skeleton rounded="full" className="h-10 w-24" />
            <Skeleton rounded="full" className="h-10 w-10" />
          </div>
        </div>
        <Skeleton rounded="lg" className="h-36 w-full" />
      </div>

      <div className="space-y-3">
        <Skeleton rounded="sm" className="h-5 w-28" />
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex gap-3">
            <Skeleton rounded="sm" className="aspect-video w-40 shrink-0 sm:w-44" />
            <div className="flex-1 space-y-2">
              <Skeleton rounded="sm" className="h-4 w-full" />
              <Skeleton rounded="sm" className="h-3 w-2/3" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
