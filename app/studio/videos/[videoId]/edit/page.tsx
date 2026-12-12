import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import EditVideoForm from "@/components/studio/EditVideoForm";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { getCreatorVideoById } from "@/features/videos/service";

export const metadata: Metadata = {
  title: "Edit Video · Creator Studio · VEYRO",
  description: "Update your video title, description, tags, and visibility.",
};

type EditVideoPageProps = {
  params: Promise<{ videoId: string }>;
};

function EditVideoSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <Skeleton className="h-28 w-full rounded-card" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Skeleton className="h-96 rounded-card" />
        <Skeleton className="h-72 rounded-card" />
      </div>
    </div>
  );
}

async function EditVideoContent({ params }: EditVideoPageProps) {
  const { videoId } = await params;
  const result = await getCreatorVideoById(videoId);

  if (result.status === "ok") {
    return (
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <EditVideoForm video={result.video} />
      </div>
    );
  }

  if (result.status === "not_found") {
    notFound();
  }

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Sign in to edit this video"
          message="You must be signed in as the video owner to update details."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <ErrorState
        title="Could not load video details"
        message="Please refresh the page to try loading this video again."
      />
    </div>
  );
}

export default function EditVideoPage(props: EditVideoPageProps) {
  return (
    <Suspense fallback={<EditVideoSkeleton />}>
      <EditVideoContent {...props} />
    </Suspense>
  );
}
