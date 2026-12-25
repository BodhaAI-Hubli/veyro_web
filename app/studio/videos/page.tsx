import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Film, Upload } from "lucide-react";
import StudioStorageBar from "@/components/studio/StudioStorageBar";
import StudioVideoActions from "@/components/studio/StudioVideoActions";
import VideoStatusBadge from "@/components/studio/VideoStatusBadge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import {
  formatDislikes,
  formatLikes,
  formatStorageBytes,
  formatUploadDate,
  formatViews,
} from "@/features/videos";
import { getCreatorVideos } from "@/features/videos/service";

export const metadata: Metadata = {
  title: "Your Videos · Creator Studio · VEYRO",
  description: "View, edit, and manage all uploaded videos and drafts on VEYRO.",
};

type StudioVideosPageProps = {
  searchParams: Promise<{ page?: string }>;
};

function StudioVideosSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <Skeleton className="h-20 w-full rounded-card" />
      <Skeleton className="h-24 w-full rounded-card" />
      <Skeleton className="h-80 w-full rounded-card" />
    </div>
  );
}

function parsePageParam(rawPage: string | undefined): number {
  const parsed = Number.parseInt(rawPage ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

async function StudioVideosContent({ searchParams }: StudioVideosPageProps) {
  const resolvedSearchParams = await searchParams;
  const page = parsePageParam(resolvedSearchParams.page);
  const result = await getCreatorVideos({ page, pageSize: 12 });

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Sign in to view your videos"
          message="Manage your uploads, visibility settings, and drafts after signing in."
        />
      </div>
    );
  }

  if (result.status === "no_channel") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-8 text-center">
          <h1 className="text-xl font-bold text-white">Channel setup needed</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-veyro-muted">
            Finish creating your channel before uploading or managing videos.
          </p>
          <Link
            href="/onboarding"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-control bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Create channel
          </Link>
        </div>
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          title="Could not load your videos"
          message="Please refresh the page to retry loading your Studio library."
        />
      </div>
    );
  }

  const { videos, totalCount, page: currentPage, totalPages, usedBytes, quotaBytes } =
    result;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-veyro-muted hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Creator Studio</span>
          </Link>
          <h1 className="text-2xl font-bold text-white">Your videos</h1>
          <p className="text-sm text-veyro-muted">
            {totalCount} {totalCount === 1 ? "video" : "videos"} in your channel library
          </p>
        </div>

        <Link
          href="/studio/upload"
          className="inline-flex h-10 items-center gap-2 rounded-control bg-veyro-coral px-4 text-sm font-semibold text-white transition hover:brightness-110"
        >
          <Upload className="h-4 w-4" />
          <span>Upload MP4</span>
        </Link>
      </header>

      <StudioStorageBar usedBytes={usedBytes} quotaBytes={quotaBytes} />

      {videos.length === 0 ? (
        <EmptyState
          title="No videos in your studio yet"
          message="Once you start uploading an MP4, drafts and ready videos will appear here."
          icon={<Film className="h-6 w-6 text-veyro-muted" />}
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-slate-800 bg-veyro-surface">
          <div className="divide-y divide-slate-800">
            {videos.map((video) => {
              const isWatchable = video.status === "ready";
              return (
                <article
                  key={video.id}
                  className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <Link
                      href={`/studio/videos/${video.id}/edit`}
                      className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-control bg-veyro-bg sm:w-40"
                    >
                      {video.thumbnail_url ? (
                        <Image
                          src={video.thumbnail_url}
                          alt={video.title}
                          fill
                          sizes="160px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-veyro-muted">
                          <Film className="h-6 w-6" />
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div>
                        <Link
                          href={`/studio/videos/${video.id}/edit`}
                          className="line-clamp-2 text-base font-semibold text-white hover:text-veyro-coral"
                        >
                          {video.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-veyro-muted">
                          <span className="rounded-pill border border-slate-700 bg-veyro-bg px-2 py-0.5 capitalize text-veyro-secondary">
                            {video.visibility}
                          </span>
                          <span>{formatViews(video.view_count)}</span>
                          <span>·</span>
                          <span>{formatLikes(video.like_count)}</span>
                          <span>·</span>
                          <span>{formatDislikes(video.dislike_count)}</span>
                          <span>·</span>
                          <span>{formatStorageBytes(video.file_size_bytes)}</span>
                          <span>·</span>
                          <span>Uploaded {formatUploadDate(video.created_at)}</span>
                        </div>
                      </div>

                      <VideoStatusBadge
                        status={video.status}
                        processingError={video.processing_error}
                      />
                    </div>
                  </div>

                  <div className="shrink-0">
                    <StudioVideoActions
                      videoId={video.id}
                      videoTitle={video.title}
                      isWatchable={isWatchable}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <nav
          aria-label="Pagination"
          className="flex items-center justify-between rounded-card border border-slate-800 bg-veyro-surface px-4 py-3 text-sm"
        >
          <span className="text-veyro-muted">
            Page {currentPage} of {totalPages}
          </span>

          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={`/studio/videos?page=${currentPage - 1}`}
                className="inline-flex h-9 items-center gap-1 rounded-control border border-slate-700 bg-veyro-surface-alt px-3 text-xs font-medium text-white hover:border-slate-500"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </Link>
            ) : (
              <span className="inline-flex h-9 items-center gap-1 rounded-control border border-slate-800 px-3 text-xs font-medium text-slate-600">
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </span>
            )}

            {currentPage < totalPages ? (
              <Link
                href={`/studio/videos?page=${currentPage + 1}`}
                className="inline-flex h-9 items-center gap-1 rounded-control border border-slate-700 bg-veyro-surface-alt px-3 text-xs font-medium text-white hover:border-slate-500"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </Link>
            ) : (
              <span className="inline-flex h-9 items-center gap-1 rounded-control border border-slate-800 px-3 text-xs font-medium text-slate-600">
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </span>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}

export default function StudioVideosPage(props: StudioVideosPageProps) {
  return (
    <Suspense fallback={<StudioVideosSkeleton />}>
      <StudioVideosContent {...props} />
    </Suspense>
  );
}
