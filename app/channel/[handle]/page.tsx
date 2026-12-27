import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Video } from "lucide-react";
import ChannelSkeleton from "@/components/channels/ChannelSkeleton";
import SubscribeButton from "@/components/channels/SubscribeButton";
import VideoCard from "@/components/home/VideoCard";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import Footer from "@/components/layout/Footer";
import { Avatar, EmptyState } from "@/components/ui";
import {
  getChannelByHandle,
  getChannelVideos,
  getChannelViewerState,
} from "@/features/channels/service";
import { formatSubscribers } from "@/features/videos";

type ChannelPageProps = {
  params: Promise<{ handle: string }>;
};

export async function generateMetadata({
  params,
}: ChannelPageProps): Promise<Metadata> {
  const { handle } = await params;
  const channel = await getChannelByHandle(handle);

  if (!channel) {
    return {
      title: "Channel · VEYRO",
      description: "Explore creators on VEYRO.",
    };
  }

  const description =
    channel.description?.trim().slice(0, 160) ||
    `Watch videos from ${channel.channel_name} (@${channel.handle}) on VEYRO.`;
  const ogImage = channel.banner_url || channel.avatar_url;

  return {
    title: `${channel.channel_name} (@${channel.handle}) · VEYRO`,
    description,
    openGraph: {
      title: `${channel.channel_name} (@${channel.handle})`,
      description,
      type: "profile",
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
  };
}

export default function ChannelPage({ params }: ChannelPageProps) {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-[calc(4rem+env(safe-area-inset-bottom))] text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-container flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<ChannelSkeleton />}>
              <ChannelContent params={params} />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}

async function ChannelSubscribeAction({
  channelId,
  channelProfileId,
  subscriberCount,
}: {
  channelId: string;
  channelProfileId: string;
  subscriberCount: number;
}) {
  const viewerState = await getChannelViewerState(channelId, channelProfileId);

  return (
    <SubscribeButton
      channelId={channelId}
      initialSubscribed={viewerState.isSubscribed}
      initialSubscriberCount={subscriberCount}
      isSignedIn={viewerState.isSignedIn}
      isOwnChannel={viewerState.isOwnChannel}
      showSubscriberCount={false}
    />
  );
}

async function ChannelContent({ params }: ChannelPageProps) {
  const { handle } = await params;
  const channel = await getChannelByHandle(handle);

  if (!channel) {
    notFound();
  }

  const { videos, loadError } = await getChannelVideos(channel.id, 24);
  const videoCountLabel = `${videos.length} ${
    videos.length === 1 ? "video" : "videos"
  }`;

  return (
    <div className="space-y-8">
      {/* Banner */}
      <div className="relative h-36 w-full overflow-hidden rounded-card border border-white/[0.07] bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-coral/25 sm:h-48 lg:h-56">
        {channel.banner_url && (
          <Image
            src={channel.banner_url}
            alt={`${channel.channel_name} banner`}
            fill
            sizes="(max-width: 1280px) 100vw, 1280px"
            unoptimized
            className="object-cover"
          />
        )}
      </div>

      {/* Channel header */}
      <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-6 sm:flex-row sm:items-center">
        <Avatar
          src={channel.avatar_url}
          alt={`${channel.channel_name} avatar`}
          name={channel.channel_name}
          size="xl"
          ring
        />

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold text-white sm:text-3xl">
            {channel.channel_name}
          </h1>

          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-veyro-muted">
            <span>@{channel.handle}</span>
            <span aria-hidden="true">·</span>
            <span>{formatSubscribers(channel.subscriber_count)}</span>
            <span aria-hidden="true">·</span>
            <span>{videoCountLabel}</span>
          </div>

          {channel.description && (
            <p className="mt-3 max-w-2xl whitespace-pre-line text-sm leading-6 text-slate-300">
              {channel.description}
            </p>
          )}
        </div>

        <div className="shrink-0">
          <Suspense fallback={<div className="h-9 w-28" aria-hidden="true" />}>
            <ChannelSubscribeAction
              channelId={channel.id}
              channelProfileId={channel.profile_id}
              subscriberCount={channel.subscriber_count}
            />
          </Suspense>
        </div>
      </div>

      {/* Channel videos */}
      <section aria-label="Channel videos" className="space-y-5">
        <h2 className="text-lg font-bold text-white">Videos</h2>

        {loadError ? (
          <EmptyState
            title="Unable to load videos"
            message="This channel's videos could not be loaded right now. Please try again later."
          />
        ) : videos.length === 0 ? (
          <EmptyState
            icon={
              <Video
                size={24}
                className="text-veyro-muted"
                aria-hidden="true"
              />
            }
            title="No videos yet"
            message={`${channel.channel_name} hasn't published any public videos yet.`}
          />
        ) : (
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {videos.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
