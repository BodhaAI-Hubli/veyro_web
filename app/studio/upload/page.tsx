import { Suspense } from "react";
import UploadStudio from "@/components/studio/upload/UploadStudio";
import { Skeleton } from "@/components/ui";
import { getMyChannelDefaultRegion } from "@/features/channels/service";

export const metadata = {
  title: "Upload | VEYRO Studio",
  description: "Upload videos and Shorts on VEYRO.",
};

type UploadPageProps = {
  searchParams: Promise<{ mode?: string | string[] }>;
};

async function UploadStudioWithDefaults({ searchParams }: UploadPageProps) {
  const [resolved, defaultRegion] = await Promise.all([
    searchParams,
    getMyChannelDefaultRegion(),
  ]);
  const rawMode = Array.isArray(resolved.mode)
    ? resolved.mode[0]
    : resolved.mode;
  const initialMode = rawMode === "short" ? "short" : "video";

  return (
    <UploadStudio
      key={`${initialMode}-${defaultRegion ?? "none"}`}
      initialMode={initialMode}
      defaultRegion={defaultRegion}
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
