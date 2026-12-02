import { Skeleton } from "@/components/ui";

export default function WatchSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading video"
      className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div className="space-y-4">
        <Skeleton rounded="md" className="aspect-video w-full" />
        <Skeleton rounded="sm" className="h-7 w-3/4" />
        <div className="flex items-center gap-3">
          <Skeleton rounded="full" className="h-10 w-10" />
          <div className="space-y-2">
            <Skeleton rounded="sm" className="h-4 w-36" />
            <Skeleton rounded="sm" className="h-3 w-24" />
          </div>
        </div>
        <Skeleton rounded="lg" className="h-28 w-full" />
      </div>

      <div className="space-y-3">
        <Skeleton rounded="sm" className="h-5 w-28" />
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex gap-3">
            <Skeleton rounded="sm" className="aspect-video w-40 shrink-0" />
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
