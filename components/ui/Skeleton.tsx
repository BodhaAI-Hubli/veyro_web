import type { HTMLAttributes } from "react";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  rounded?: "sm" | "md" | "lg" | "full";
}

const ROUNDED_CLASSES = {
  sm: "rounded-md",
  md: "rounded-control",
  lg: "rounded-card",
  full: "rounded-pill",
};

/** Animated loading placeholder block. */
export function Skeleton({
  rounded = "md",
  className = "",
  ...props
}: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse bg-veyro-surface/70 ${ROUNDED_CLASSES[rounded]} ${className}`}
      {...props}
    />
  );
}

/** Loading skeleton matching the VideoCard aspect ratio and metadata rows. */
export function VideoCardSkeleton() {
  return (
    <div className="min-w-0" aria-hidden="true">
      <Skeleton rounded="md" className="aspect-video w-full" />
      <div className="mt-3 flex gap-3">
        <Skeleton rounded="full" className="h-10 w-10 shrink-0" />
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton rounded="sm" className="h-4 w-11/12" />
          <Skeleton rounded="sm" className="h-3 w-1/2" />
          <Skeleton rounded="sm" className="h-3 w-1/3" />
        </div>
      </div>
    </div>
  );
}

/** Responsive grid of VideoCardSkeleton placeholders for route loading states. */
export function VideoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading videos"
      className="grid grid-cols-1 gap-x-5 gap-y-8 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
    >
      {Array.from({ length: count }).map((_, index) => (
        <VideoCardSkeleton key={index} />
      ))}
    </div>
  );
}

export default Skeleton;
