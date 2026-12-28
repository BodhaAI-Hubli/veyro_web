import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Film, Upload, Video } from "lucide-react";
import StudioDefaultRegionCard from "@/components/studio/StudioDefaultRegionCard";
import StudioStorageBar from "@/components/studio/StudioStorageBar";
import VideoStatusBadge from "@/components/studio/VideoStatusBadge";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import {
  formatDislikes,
  formatLikes,
  formatUploadDate,
  formatViews,
} from "@/features/videos";
import { getMyChannelDefaults } from "@/features/channels/service";
import { getCreatorVideos } from "@/features/videos/service";

export const metadata: Metadata = {
  title: "Creator Studio · VEYRO",
  description: "Manage your channel, uploads, and storage quota on VEYRO.",
};

function StudioOverviewSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <Skeleton className="h-24 w-full rounded-card" />
      <Skeleton className="h-28 w-full rounded-card" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-24 rounded-card" />
        <Skeleton className="h-24 rounded-card" />
        <Skeleton className="h-24 rounded-card" />
        <Skeleton className="h-24 rounded-card" />
      </div>
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
  );
}

async function StudioOverviewContent() {
  const [result, channelDefaults] = await Promise.all([
    getCreatorVideos({ page: 1, pageSize: 5 }),
    getMyChannelDefaults(),
  ]);

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Sign in to open Creator Studio"
          message="Your videos, drafts, and channel storage usage are available after signing in."
        />
      </div>
    );
  }

  if (result.status === "no_channel") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-8 text-center">
          <h1 className="text-xl font-bold text-white">Finish setting up your channel</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-veyro-muted">
            Create your channel handle first to start uploading and managing videos in Creator Studio.
          </p>
          <Link
            href="/onboarding"
            className="mt-6 inline-flex h-10 items-center justify-center rounded-control bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Set up channel
          </Link>
        </div>
      </div>
    );
  }

  if (result.status === "error" || !result.channel) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <ErrorState
          title="Could not load Creator Studio"
          message="There was a problem fetching your channel and videos. Refresh the page to try again."
        />
      </div>
    );
  }

  const { channel, videos, usedBytes, quotaBytes, statusCounts } = result;
  const inProgressCount =
    statusCounts.draft + statusCounts.uploaded + statusCounts.processing;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-slate-800 bg-veyro-surface p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-veyro-coral">
            Creator Studio
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">
            {channel.channel_name}
          </h1>
          <p className="mt-0.5 text-sm text-veyro-muted">
            @{channel.handle} ·{" "}
            <Link
              href={`/channel/${channel.handle}`}
              className="text-veyro-secondary underline-offset-2 hover:text-white hover:underline"
            >
              View public channel
            </Link>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/studio/videos"
            className="inline-flex h-10 items-center gap-2 rounded-control border border-slate-700 bg-veyro-surface-alt px-4 text-sm font-semibold text-white transition hover:border-slate-500"
          >
            <Video className="h-4 w-4" />
            <span>Your videos</span>
          </Link>
          <Link
            href="/studio/upload"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-veyro-coral px-4 text-sm font-semibold text-white transition hover:brightness-110"
          >
            <Upload className="h-4 w-4" />
            <span>Upload MP4</span>
          </Link>
        </div>
      </header>

      <StudioStorageBar usedBytes={usedBytes} quotaBytes={quotaBytes} />

      <section
        aria-label="Video status summary"
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-4">
          <p className="text-xs font-medium text-veyro-muted">Total videos</p>
          <p className="mt-2 text-2xl font-bold text-white">{statusCounts.total}</p>
        </div>
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-4">
          <p className="text-xs font-medium text-veyro-muted">Ready</p>
          <p className="mt-2 text-2xl font-bold text-emerald-300">
            {statusCounts.ready}
          </p>
        </div>
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-4">
          <p className="text-xs font-medium text-veyro-muted">Drafts &amp; in progress</p>
          <p className="mt-2 text-2xl font-bold text-veyro-gold">
            {inProgressCount}
          </p>
        </div>
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-4">
          <p className="text-xs font-medium text-veyro-muted">Failed uploads</p>
          <p className="mt-2 text-2xl font-bold text-veyro-coral">
            {statusCounts.failed}
          </p>
        </div>
      </section>

      <StudioDefaultRegionCard
        initialRegion={channelDefaults.region ?? result.channel?.region ?? null}
        initialArea={channelDefaults.area}
        initialPrimaryCategory={channelDefaults.primary_category}
      />

      <section className="rounded-card border border-slate-800 bg-veyro-surface p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-white">Recent uploads</h2>
          {statusCounts.total > 0 && (
            <Link
              href="/studio/videos"
              className="inline-flex items-center gap-1 text-sm font-medium text-veyro-coral hover:underline"
            >
              <span>Manage all ({statusCounts.total})</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>

        {videos.length === 0 ? (
          <EmptyState
            title="No videos uploaded yet"
            message="Upload your first H.264 MP4 (up to 100 MB, 720p max) to publish on Veyro."
            icon={<Film className="h-6 w-6 text-veyro-muted" />}
          />
        ) : (
          <div className="divide-y divide-slate-800">
            {videos.map((video) => (
              <div
                key={video.id}
                className="flex flex-col gap-3 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <Link
                    href={`/studio/videos/${video.id}/edit`}
                    className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-control bg-veyro-bg"
                  >
                    {video.thumbnail_url ? (
                      <Image
                        src={video.thumbnail_url}
                        alt={video.title}
                        fill
                        sizes="112px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-veyro-muted">
                        <Film className="h-5 w-5" />
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 space-y-1">
                    <Link
                      href={`/studio/videos/${video.id}/edit`}
                      className="block truncate text-sm font-semibold text-white hover:text-veyro-coral"
                    >
                      {video.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-veyro-muted">
                      <span className="capitalize">{video.visibility}</span>
                      <span>·</span>
                      <span>{formatViews(video.view_count)}</span>
                      <span>·</span>
                      <span>{formatLikes(video.like_count)}</span>
                      <span>·</span>
                      <span>{formatDislikes(video.dislike_count)}</span>
                      <span>·</span>
                      <span>{formatUploadDate(video.created_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                  <VideoStatusBadge
                    status={video.status}
                    processingError={video.processing_error}
                  />
                  <Link
                    href={`/studio/videos/${video.id}/edit`}
                    className="inline-flex h-8 items-center rounded-control border border-slate-700 bg-veyro-surface-alt px-3 text-xs font-medium text-white transition hover:border-slate-500"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function StudioHomePage() {
  return (
    <Suspense fallback={<StudioOverviewSkeleton />}>
      <StudioOverviewContent />
    </Suspense>
  );
}
