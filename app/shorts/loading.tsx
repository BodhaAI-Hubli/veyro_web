import { Skeleton } from "@/components/ui";

export default function ShortsLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-veyro-bg px-4 py-8">
      <Skeleton className="h-[78vh] w-full max-w-[420px] rounded-card" />
    </div>
  );
}
