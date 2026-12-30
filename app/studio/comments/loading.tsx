import { Skeleton } from "@/components/ui";

export default function StudioCommentsLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <Skeleton className="h-16 w-full rounded-card" />
      <Skeleton className="h-72 w-full rounded-card" />
    </div>
  );
}
