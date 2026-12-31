import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Film, MapPin, MessageSquare, Upload, Video } from "lucide-react";
import {
  StudioChecklistCard,
  StudioSummaryCards,
} from "@/components/studio/StudioDashboardCards";
import StudioStorageBar from "@/components/studio/StudioStorageBar";
import VideoStatusBadge from "@/components/studio/VideoStatusBadge";
import { EmptyState, ErrorState, Skeleton, TimeAgo } from "@/components/ui";
import {
  LAUNCH_CITY,
  getCreatorCategoryBySlug,
  getLocalAreaBySlug,
} from "@/config/hubli-dharwad";
import { getMyChannelDefaults } from "@/features/channels/service";
import { getCreatorDashboardExtras } from "@/features/channels/studio-dashboard";
import {
  formatDislikes,
  formatLikes,
  formatUploadDate,
  formatViews,
} from "@/features/videos";
import { getCreatorVideos } from "@/features/videos/service";

export const metadata: Metadata = {
  title: "Creator Studio · VEYRO",
  description: "Manage your channel, uploads, performance, and storage quota on VEYRO.",
};

function StudioOverviewSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <Skeleton className="h-24 w-full rounded-card" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-28 rounded-card" />
        <Skeleton className="h-28 rounded-card" />
      </div>
      <Skeleton className="h-64 w-full rounded-card" />
    </div>
  );
}

async function StudioOverviewContent() {
  const [result, channelDefaults, extras] = await Promise.all([
    getCreatorVideos({ page: 1, pageSize: 5 }),
    getMyChannelDefaults(),
    getCreatorDashboardExtras(),
  ]);

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Sign in to open Creator Studio"
          message="Your videos, drafts, and channel stats are available after signing in."
        />
      </div>
    );
  }

  if (result.status === "no_channel") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <div className="rounded-card border border-slate-800 bg-veyro-surface p-8 text-center">
          <h1 className="text-xl font-bold text-white">
            Finish setting up your channel
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-veyro-muted">
            Create your channel handle first to start uploading and managing
            videos in Creator Studio.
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
  const latestReady = videos.find((v) => v.status === "ready") ?? videos[0] ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-slate-800 bg-veyro-surface p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-veyro-coral">
            Channel dashboard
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
            <Video className="h-4 w-4" aria-hidden="true" />
            <span>Content</span>
          </Link>
          <Link
            href="/studio/upload"
            className="inline-flex h-10 items-center gap-2 rounded-control bg-veyro-coral px-4 text-sm font-semibold text-white transition hover:brightness-110"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            <span>Upload MP4</span>
          </Link>
        </div>
      </header>

      <StudioSummaryCards
        metrics={extras.metrics}
        unavailable={extras.metricsUnavailable}
      />

      <StudioChecklistCard checklist={extras.checklist} />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Latest content performance */}
        <section className="rounded-card border border-slate-800 bg-veyro-surface p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-white">
              Latest content performance
            </h2>
            <Link
              href="/studio/analytics"
              className="text-xs font-medium text-veyro-coral hover:underline"
            >
              Analytics
            </Link>
          </div>

          {latestReady ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3.5">
                <Link
                  href={`/studio/videos/${latestReady.id}/edit`}
                  className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-control bg-veyro-bg"
                >
                  {latestReady.thumbnail_url ? (
                    <Image
                      src={latestReady.thumbnail_url}
                      alt={latestReady.title}
                      fill
                      sizes="128px"
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-veyro-muted">
                      <Film className="h-5 w-5" aria-hidden="true" />
                    </div>
                  )}
                </Link>
                <div className="min-w-0 flex-1 space-y-1">
                  <Link
                    href={`/studio/videos/${latestReady.id}/edit`}
                    className="line-clamp-2 text-sm font-semibold text-white hover:text-veyro-coral"
                  >
                    {latestReady.title}
                  </Link>
                  <p className="text-xs text-veyro-muted">
                    {formatUploadDate(latestReady.created_at)}
                  </p>
                  <VideoStatusBadge
                    status={latestReady.status}
                    processingError={latestReady.processing_error}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-control bg-veyro-bg p-3 text-xs sm:grid-cols-4">
                <div>
                  <p className="text-veyro-muted">Views</p>
                  <p className="font-semibold text-white">
                    {formatViews(latestReady.view_count)}
                  </p>
                </div>
                <div>
                  <p className="text-veyro-muted">Likes</p>
                  <p className="font-semibold text-white">
                    {formatLikes(latestReady.like_count)}
                  </p>
                </div>
                <div>
                  <p className="text-veyro-muted">Comments</p>
                  <p className="font-semibold text-white">
                    {latestReady.comment_count}
                  </p>
                </div>
                <div>
                  <p className="text-veyro-muted">Dislikes</p>
                  <p className="font-semibold text-veyro-muted">
                    {formatDislikes(latestReady.dislike_count)}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              title="No uploads yet"
              message="Upload your first MP4 to see real performance here."
              icon={<Film className="h-5 w-5 text-veyro-muted" />}
            />
          )}
        </section>

        {/* Latest comments */}
        <section className="rounded-card border border-slate-800 bg-veyro-surface p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-2 text-base font-semibold text-white">
              <MessageSquare className="h-4 w-4 text-veyro-gold" aria-hidden="true" />
              <span>Latest comments</span>
            </h2>
            <Link
              href="/studio/comments"
              className="text-xs font-medium text-veyro-coral hover:underline"
            >
              Manage all
            </Link>
          </div>

          {extras.latestComments.length === 0 ? (
            <p className="text-xs text-veyro-muted">
              No comments on your videos yet.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800">
              {extras.latestComments.map((comment) => (
                <li key={comment.id} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                  <p className="line-clamp-2 text-xs text-white">
                    {comment.body}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-veyro-muted">
                    <span className="truncate font-medium text-veyro-secondary">
                      {comment.videoTitle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <TimeAgo dateTime={comment.createdAt} />
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <StudioStorageBar usedBytes={usedBytes} quotaBytes={quotaBytes} />

      <section className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-slate-800 bg-veyro-surface p-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-veyro-gold/15 text-veyro-gold">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">
              Channel defaults ({LAUNCH_CITY.nameEn})
            </h2>
            <p className="mt-0.5 truncate text-xs text-veyro-muted">
              {(() => {
                const area = getLocalAreaBySlug(channelDefaults.area);
                const category = getCreatorCategoryBySlug(
                  channelDefaults.primary_category,
                );
                if (area || category) {
                  return [area?.nameEn, category?.label]
                    .filter(Boolean)
                    .join(" · ");
                }
                return "Set your default area, category, branding, and featured video in Customization.";
              })()}
            </p>
          </div>
        </div>

        <Link
          href="/studio/customization"
          className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-pill border border-white/10 bg-veyro-surface-alt px-4 text-xs font-semibold text-white transition hover:border-white/25 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <span>Edit in Customization</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </section>

      <section className="rounded-card border border-slate-800 bg-veyro-surface p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-white">Recent uploads</h2>
          {statusCounts.total > 0 && (
            <Link
              href="/studio/videos"
              className="inline-flex items-center gap-1 text-xs font-medium text-veyro-coral hover:underline"
            >
              <span>Manage all ({statusCounts.total})</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
                className="flex flex-col gap-3 py-3.5 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Link
                    href={`/studio/videos/${video.id}/edit`}
                    className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-control bg-veyro-bg"
                  >
                    {video.thumbnail_url ? (
                      <Image
                        src={video.thumbnail_url}
                        alt={video.title}
                        fill
                        sizes="96px"
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-veyro-muted">
                        <Film className="h-4 w-4" aria-hidden="true" />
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
                      <span>{formatUploadDate(video.created_at)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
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
