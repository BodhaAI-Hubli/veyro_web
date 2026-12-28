import { Skeleton } from "@/components/ui";

export function CreatorsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="flex gap-2 overflow-hidden">
        <Skeleton className="h-9 w-24 shrink-0 rounded-lg" />
        <Skeleton className="h-9 w-28 shrink-0 rounded-lg" />
        <Skeleton className="h-9 w-24 shrink-0 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-44 rounded-card" />
        ))}
      </div>
    </div>
  );
}

export default function CreatorsLoading() {
  return (
    <main className="min-h-screen bg-veyro-bg px-4 py-6 text-white sm:px-6">
      <CreatorsSkeleton />
    </main>
  );
}
