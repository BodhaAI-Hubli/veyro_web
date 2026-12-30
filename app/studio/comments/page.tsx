import type { Metadata } from "next";
import { Suspense } from "react";
import { MessageSquare } from "lucide-react";
import StudioCommentsList from "@/components/studio/StudioCommentsList";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { listCreatorVideoComments } from "@/features/comments/service";

export const metadata: Metadata = {
  title: "Comments · Creator Studio · VEYRO",
  description: "Review, delete, and report comments across your videos.",
};

type CommentsPageProps = {
  searchParams: Promise<{
    video?: string | string[];
    page?: string | string[];
  }>;
};

function CommentsSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
      <Skeleton className="h-16 w-full rounded-card" />
      <Skeleton className="h-72 w-full rounded-card" />
    </div>
  );
}

function firstParam(raw?: string | string[]): string {
  return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
}

async function CommentsContent({ searchParams }: CommentsPageProps) {
  const resolved = await searchParams;
  const videoId = firstParam(resolved.video) || null;
  const page = Number.parseInt(firstParam(resolved.page) || "1", 10);

  const result = await listCreatorVideoComments({
    videoId,
    page: Number.isFinite(page) && page > 0 ? page : 1,
    pageSize: 20,
  });

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Sign in to moderate comments"
          message="Manage comments across your videos after signing in."
        />
      </div>
    );
  }

  if (result.status === "no_channel") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Channel setup needed"
          message="Create your channel first to receive and moderate comments."
        />
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          title="Could not load comments"
          message="Please refresh the page to retry."
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <header>
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-veyro-gold">
          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Moderation</span>
        </p>
        <h1 className="mt-1 text-2xl font-bold text-white">Channel comments</h1>
        <p className="mt-0.5 text-sm text-veyro-muted">
          Review comments left on your videos. You can delete any comment or
          report abuse.
        </p>
      </header>

      <StudioCommentsList
        key={`${result.activeVideoId ?? "all"}-${result.page}`}
        initialComments={result.comments}
        videos={result.videos}
        activeVideoId={result.activeVideoId}
        page={result.page}
        hasMore={result.hasMore}
      />
    </div>
  );
}

export default function StudioCommentsPage(props: CommentsPageProps) {
  return (
    <Suspense fallback={<CommentsSkeleton />}>
      <CommentsContent {...props} />
    </Suspense>
  );
}
