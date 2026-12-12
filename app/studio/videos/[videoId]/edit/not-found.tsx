import Link from "next/link";
import { EmptyState } from "@/components/ui";

export default function EditVideoNotFound() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <EmptyState
        title="Video not found"
        message="This video may have been deleted or belongs to a different creator account."
      />
      <div className="text-center">
        <Link
          href="/studio/videos"
          className="inline-flex h-10 items-center justify-center rounded-control bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
        >
          Back to your videos
        </Link>
      </div>
    </div>
  );
}
