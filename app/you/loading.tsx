import { Skeleton } from "@/components/ui";

export function YouSkeleton() {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center gap-3 rounded-card border border-white/[0.08] bg-veyro-surface p-4">
        <Skeleton className="h-14 w-14 rounded-pill" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3.5 w-28" />
        </div>
      </div>

      <div className="flex gap-3 overflow-hidden">
        <Skeleton className="h-28 w-44 shrink-0 rounded-xl" />
        <Skeleton className="h-28 w-44 shrink-0 rounded-xl" />
      </div>

      <Skeleton className="h-60 w-full rounded-card" />
    </div>
  );
}

export default function YouLoading() {
  return (
    <main className="min-h-screen bg-veyro-bg px-4 py-6 text-white">
      <YouSkeleton />
    </main>
  );
}
