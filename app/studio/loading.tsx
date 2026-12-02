import { Skeleton } from "@/components/ui";

export default function StudioLoading() {
  return (
    <div
      role="status"
      aria-label="Loading VEYRO Studio"
      className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8"
    >
      <Skeleton rounded="sm" className="mb-3 h-4 w-44" />
      <Skeleton rounded="md" className="mb-6 h-9 w-56" />
      <Skeleton rounded="lg" className="mb-7 h-20 w-full" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Skeleton rounded="lg" className="h-[460px] w-full" />
        <Skeleton rounded="lg" className="h-[360px] w-full" />
      </div>
    </div>
  );
}
