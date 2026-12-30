import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import ChannelAboutTab from "@/components/channels/ChannelAboutTab";
import ChannelHeader from "@/components/channels/ChannelHeader";
import ChannelHomeTab from "@/components/channels/ChannelHomeTab";
import ChannelShortsTab from "@/components/channels/ChannelShortsTab";
import ChannelSkeleton from "@/components/channels/ChannelSkeleton";
import ChannelTabs from "@/components/channels/ChannelTabs";
import ChannelVideosTab from "@/components/channels/ChannelVideosTab";
import SubscribeButton from "@/components/channels/SubscribeButton";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import {
  CHANNEL_PAGE_SIZE,
  getChannelHomeShelves,
  getChannelStats,
  getChannelTabVideos,
  normalizeChannelTab,
  normalizeChannelVideoSort,
} from "@/features/channels/channel-v2";
import {
  getChannelByHandle,
  getChannelViewerState,
} from "@/features/channels/service";

type ChannelPageProps = {
  params: Promise<{ handle: string }>;
  searchParams?: Promise<{
    tab?: string | string[];
    sort?: string | string[];
    q?: string | string[];
    page?: string | string[];
  }>;
};

function firstParam(raw?: string | string[]): string {
  return (Array.isArray(raw) ? raw[0] : raw)?.trim() ?? "";
}

export async function generateMetadata({
  params,
}: Pick<ChannelPageProps, "params">): Promise<Metadata> {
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
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title: `${channel.channel_name} (@${channel.handle})`,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export default function ChannelPage({ params, searchParams }: ChannelPageProps) {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-[calc(4rem+env(safe-area-inset-bottom))] text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-container flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<ChannelSkeleton />}>
              <ChannelContent params={params} searchParams={searchParams} />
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

async function ChannelContent({ params, searchParams }: ChannelPageProps) {
  const [{ handle }, resolvedSearch] = await Promise.all([
    params,
    searchParams ?? Promise.resolve(undefined),
  ]);

  const channel = await getChannelByHandle(handle);
  if (!channel) {
    notFound();
  }

  const activeTab = normalizeChannelTab(resolvedSearch?.tab);
  const sort = normalizeChannelVideoSort(resolvedSearch?.sort);
  const search = firstParam(resolvedSearch?.q);
  const rawPage = Number.parseInt(firstParam(resolvedSearch?.page) || "1", 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const stats = await getChannelStats(channel.id);

  return (
    <div className="space-y-6">
      <ChannelHeader
        channel={channel}
        stats={stats}
        subscribeSlot={
          <Suspense fallback={<div className="h-9 w-28" aria-hidden="true" />}>
            <ChannelSubscribeAction
              channelId={channel.id}
              channelProfileId={channel.profile_id}
              subscriberCount={channel.subscriber_count}
            />
          </Suspense>
        }
      />

      <ChannelTabs handle={channel.handle} activeTab={activeTab} />

      <div className="pt-1">
        {activeTab === "home" && (
          <ChannelHomeContent
            channelId={channel.id}
            handle={channel.handle}
            channelName={channel.channel_name}
            featuredVideoId={channel.featured_video_id}
          />
        )}

        {activeTab === "videos" && (
          <ChannelVideosContent
            channelId={channel.id}
            handle={channel.handle}
            channelName={channel.channel_name}
            sort={sort}
            search={search}
            page={page}
          />
        )}

        {activeTab === "shorts" && (
          <ChannelShortsContent
            channelId={channel.id}
            handle={channel.handle}
            channelName={channel.channel_name}
            page={page}
          />
        )}

        {activeTab === "about" && (
          <ChannelAboutTab channel={channel} stats={stats} />
        )}
      </div>
    </div>
  );
}

async function ChannelHomeContent({
  channelId,
  handle,
  channelName,
  featuredVideoId,
}: {
  channelId: string;
  handle: string;
  channelName: string;
  featuredVideoId?: string | null;
}) {
  const shelves = await getChannelHomeShelves(channelId, featuredVideoId);
  return (
    <ChannelHomeTab
      handle={handle}
      channelName={channelName}
      shelves={shelves}
    />
  );
}

async function ChannelVideosContent({
  channelId,
  handle,
  channelName,
  sort,
  search,
  page,
}: {
  channelId: string;
  handle: string;
  channelName: string;
  sort: ReturnType<typeof normalizeChannelVideoSort>;
  search: string;
  page: number;
}) {
  const result = await getChannelTabVideos(channelId, {
    kind: "videos",
    sort,
    search,
    page,
    pageSize: CHANNEL_PAGE_SIZE,
  });

  return (
    <ChannelVideosTab
      handle={handle}
      channelName={channelName}
      sort={sort}
      search={search}
      result={result}
    />
  );
}

async function ChannelShortsContent({
  channelId,
  handle,
  channelName,
  page,
}: {
  channelId: string;
  handle: string;
  channelName: string;
  page: number;
}) {
  const result = await getChannelTabVideos(channelId, {
    kind: "shorts",
    sort: "latest",
    page,
    pageSize: CHANNEL_PAGE_SIZE,
  });

  return (
    <ChannelShortsTab
      handle={handle}
      channelName={channelName}
      result={result}
    />
  );
}
