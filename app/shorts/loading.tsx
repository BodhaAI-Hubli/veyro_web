import { ShortsStageSkeleton } from "@/components/shorts/ShortsPageLayout";

export default function ShortsLoading() {
  return (
    <div className="min-h-[100dvh] bg-veyro-bg pt-16">
      <ShortsStageSkeleton />
    </div>
  );
}
