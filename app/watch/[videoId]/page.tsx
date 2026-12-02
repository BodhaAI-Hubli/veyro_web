import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import { Avatar, ErrorState } from "@/components/ui";
import ExpandableDescription from "@/components/watch/ExpandableDescription";
import RelatedVideosList from "@/components/watch/RelatedVideosList";
import VideoPlayer from "@/components/watch/VideoPlayer";
import WatchSkeleton from "@/components/watch/WatchSkeleton";
import {
  formatUploadDate,
  getVideoChannel,
  timeAgo,
} from "@/features/videos";
import {
  getPublicWatchMetadata,
  getVideoById,
} from "@/features/videos/service";

type WatchPageProps = {
  params: Promise<{ videoId: string }>;
};

export async function generateMetadata({
  params,
}: WatchPageProps): Promise<Metadata> {
  const { videoId } = await params;
  const video = await getPublicWatchMetadata(videoId);

  if (!video) {
    return {
      title: "Watch · VEYRO",
      description: "Watch videos on VEYRO.",
    };
  }

  const description =
    video.description?.trim().slice(0, 160) || "Watch this video on VEYRO.";

  return {
    title: `${video.title} · VEYRO`,
    description,
    openGraph: {
      title: video.title,
      description,
      type: "video.other",
      images: video.thumbnail_url ? [{ url: video.thumbnail_url }] : undefined,
    },
  };
}

export default function WatchPage({ params }: WatchPageProps) {
  return (
    <main className="min-h-screen bg-veyro-bg pb-20 text-white lg:pb-8">
      <Header />

      <div className="flex">
        <Sidebar />

        <section className="min-w-0 flex-1">
          <div className="mx-auto max-w-container px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<WatchSkeleton />}>
              <WatchContent params={params} />
            </Suspense>
          </div>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}

async function WatchContent({ params }: WatchPageProps) {
  const { videoId } = await params;
  const result = await getVideoById(videoId);

  if (result.status === "not_found") {
    notFound();
  }

  const { video, relatedVideos } = result;
  const channel = getVideoChannel(video);
  const channelName = channel?.channel_name ?? "VEYRO Creator";
  const channelHandle = channel?.handle ?? null;
  const channelHref = channelHandle
    ? `/channel/${encodeURIComponent(channelHandle)}`
    : null;
  const uploadDate = formatUploadDate(video.created_at);
  const relativeTime = timeAgo(video.created_at);

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        {result.status === "ready" && video.playback_url ? (
          <VideoPlayer
            src={video.playback_url}
            poster={video.thumbnail_url}
            title={video.title}
          />
        ) : (
          <div className="flex aspect-video items-center justify-center rounded-control border border-white/10 bg-veyro-surface-alt p-6">
            <ErrorState
              title="Playback unavailable"
              message="We could not generate a playback URL for this video right now. Please refresh or try again later."
              action={
                <Link
                  href="/"
                  className="rounded-control border border-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
                >
                  Back to home
                </Link>
              }
            />
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-start justify-between gap-2">
          <h1 className="text-xl font-bold leading-snug text-white sm:text-2xl">
            {video.title}
          </h1>

          {video.visibility && video.visibility !== "public" && (
            <span className="rounded-pill border border-white/10 bg-veyro-surface px-3 py-1 text-xs font-medium capitalize text-veyro-secondary">
              {video.visibility}
            </span>
          )}
        </div>

        {/* Channel row */}
        <div className="mt-4 flex items-center gap-3">
          {channelHref ? (
            <Link
              href={channelHref}
              aria-label={`Visit ${channelName} channel`}
              className="shrink-0 rounded-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Avatar
                src={channel?.avatar_url}
                alt={`${channelName} avatar`}
                name={channelName}
                size="md"
                ring={!channel?.avatar_url}
              />
            </Link>
          ) : (
            <Avatar
              src={channel?.avatar_url}
              alt={`${channelName} avatar`}
              name={channelName}
              size="md"
              ring={!channel?.avatar_url}
            />
          )}

          <div className="min-w-0">
            {channelHref ? (
              <Link
                href={channelHref}
                className="block truncate text-sm font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                {channelName}
              </Link>
            ) : (
              <p className="truncate text-sm font-semibold text-white">
                {channelName}
              </p>
            )}

            {channelHandle && (
              <Link
                href={channelHref ?? "#"}
                className="block truncate text-xs text-veyro-muted hover:text-white"
              >
                @{channelHandle}
              </Link>
            )}
          </div>
        </div>

        <ExpandableDescription
          description={video.description}
          uploadDate={uploadDate}
          relativeTime={relativeTime}
          category={video.category}
          language={video.language}
          tags={video.tags}
        />
      </div>

      <RelatedVideosList videos={relatedVideos} />
    </div>
  );
}
