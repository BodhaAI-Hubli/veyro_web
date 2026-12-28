import { Suspense } from "react";
import UploadStudio from "@/components/studio/upload/UploadStudio";
import { Skeleton } from "@/components/ui";
import { LAUNCH_CITY } from "@/config/hubli-dharwad";
import { getMyChannelDefaults } from "@/features/channels/service";

export const metadata = {
  title: "Upload | VEYRO Studio",
  description: "Upload videos and Shorts on VEYRO.",
};

type UploadPageProps = {
  searchParams: Promise<{ mode?: string | string[] }>;
};

async function UploadStudioWithDefaults({ searchParams }: UploadPageProps) {
  const [resolved, defaults] = await Promise.all([
    searchParams,
    getMyChannelDefaults(),
  ]);
  const rawMode = Array.isArray(resolved.mode)
    ? resolved.mode[0]
    : resolved.mode;
  const initialMode = rawMode === "short" ? "short" : "video";
  const defaultRegion = defaults.region ?? LAUNCH_CITY.slug;

  return (
    <UploadStudio
      key={`${initialMode}-${defaultRegion}-${defaults.area ?? "none"}-${defaults.primary_category ?? "none"}`}
      initialMode={initialMode}
      defaultRegion={defaultRegion}
      defaultArea={defaults.area}
      defaultCategory={defaults.primary_category}
    />
  );
}

export default function UploadPage(props: UploadPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <Skeleton className="h-20 w-72 rounded-card" />
          <Skeleton className="h-[520px] w-full rounded-card" />
        </div>
      }
    >
      <UploadStudioWithDefaults searchParams={props.searchParams} />
    </Suspense>
  );
}
