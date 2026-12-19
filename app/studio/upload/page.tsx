import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import UploadStudio from "@/components/studio/upload/UploadStudio";

export const metadata = {
  title: "Upload | VEYRO Studio",
  description: "Upload videos and Shorts on VEYRO.",
};

type UploadPageProps = {
  searchParams: Promise<{ mode?: string | string[] }>;
};

async function UploadPageContent({ searchParams }: UploadPageProps) {
  const resolved = await searchParams;
  const rawMode = Array.isArray(resolved.mode)
    ? resolved.mode[0]
    : resolved.mode;
  const initialMode = rawMode === "short" ? "short" : "video";

  return <UploadStudio key={initialMode} initialMode={initialMode} />;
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
      <UploadPageContent searchParams={props.searchParams} />
    </Suspense>
  );
}
