import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import Footer from "@/components/layout/Footer";
import RelatedVideosList from "@/components/watch/RelatedVideosList";
import WatchPlaybackShell from "@/components/watch/WatchPlaybackShell";
import WatchSkeleton from "@/components/watch/WatchSkeleton";
import { listVideoComments } from "@/features/comments/service";
import { formatUploadDate, getVideoChannel } from "@/features/videos";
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
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-20 text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-container flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<WatchSkeleton />}>
              <WatchContent params={params} />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}

async function WatchContent({ params }: WatchPageProps) {
  const [{ videoId }, { userId }] = await Promise.all([params, auth()]);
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
  const initialComments = await listVideoComments(video.id, {
    page: 1,
    pageSize: 20,
  });

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <WatchPlaybackShell
        video={video}
        isPlaybackReady={result.status === "ready"}
        isSignedIn={Boolean(userId)}
        channelName={channelName}
        channelAvatarUrl={channel?.avatar_url ?? null}
        channelHandle={channelHandle}
        channelHref={channelHref}
        uploadDate={uploadDate}
        initialComments={initialComments}
      />

      <RelatedVideosList videos={relatedVideos} />
    </div>
  );
}
