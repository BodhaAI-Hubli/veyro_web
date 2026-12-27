import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  LayoutGrid,
  List,
  ListVideo,
  Users,
} from "lucide-react";
import ManageSubscriptionsButton from "@/components/channels/ManageSubscriptionsButton";
import SubscriptionListRow from "@/components/channels/SubscriptionListRow";
import VideoCard from "@/components/home/VideoCard";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import SidebarSubscriptions from "@/components/layout/SidebarSubscriptions";
import SidebarWatchLaterCount from "@/components/layout/SidebarWatchLaterCount";
import {
  Avatar,
  EmptyState,
  ErrorState,
  Skeleton,
  VideoGridSkeleton,
} from "@/components/ui";
import { getUserSubscriptionsFeed } from "@/features/channels/service";

export const metadata: Metadata = {
  title: "Subscriptions · VEYRO",
  description: "Latest videos from the channels you follow on VEYRO.",
};

type SubscriptionsViewMode = "grid" | "list";

type SubscriptionsPageProps = {
  searchParams: Promise<{ page?: string; channel?: string; view?: string }>;
};

function parsePageParam(rawPage: string | undefined): number {
  const parsed = Number.parseInt(rawPage ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function parseViewParam(rawView: string | undefined): SubscriptionsViewMode {
  return rawView === "list" ? "list" : "grid";
}

function buildSubscriptionsHref(options: {
  page?: number;
  channelId?: string | null;
  view?: SubscriptionsViewMode;
}): string {
  const params = new URLSearchParams();
  if (options.channelId) {
    params.set("channel", options.channelId);
  }
  if (options.view === "list") {
    params.set("view", "list");
  }
  if (options.page && options.page > 1) {
    params.set("page", String(options.page));
  }
  const query = params.toString();
  return query ? `/subscriptions?${query}` : "/subscriptions";
}

function SubscriptionsSkeleton() {
  return (
    <div className="space-y-7">
      <div className="flex gap-4 overflow-hidden pb-1">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="flex w-16 shrink-0 flex-col items-center gap-2">
            <Skeleton rounded="full" className="h-12 w-12" />
            <Skeleton rounded="sm" className="h-3 w-12" />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-9 w-40" />
      </div>

      <VideoGridSkeleton />
    </div>
  );
}

async function SubscriptionsContent({
  searchParams,
}: SubscriptionsPageProps) {
  const resolved = await searchParams;
  const page = parsePageParam(resolved.page);
  const viewMode = parseViewParam(resolved.view);
  const requestedChannelId = resolved.channel?.trim() || null;

  const result = await getUserSubscriptionsFeed({
    page,
    pageSize: 12,
    channelId: requestedChannelId,
  });

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <EmptyState
          icon={
            <ListVideo
              size={24}
              className="text-veyro-muted"
              aria-hidden="true"
            />
          }
          title="Sign in to view your subscriptions"
          message="Follow creators across Veyro to get a tailored feed of their latest videos."
        />
        <div className="mt-5">
          <Link
            href="/sign-in?redirect_url=%2Fsubscriptions"
            className="inline-flex h-10 items-center justify-center rounded-control bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="py-10">
        <ErrorState
          title="Could not load subscriptions"
          message="There was a problem loading your subscribed channels. Refresh to try again."
        />
      </div>
    );
  }

  const {
    channels,
    activeChannelId,
    videos,
    totalCount,
    page: currentPage,
    totalPages,
  } = result;

  if (channels.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <EmptyState
          icon={
            <Compass
              size={24}
              className="text-veyro-muted"
              aria-hidden="true"
            />
          }
          title="No subscriptions yet"
          message="Subscribe to creators you enjoy and their newest public videos will show up right here."
        />
        <div className="mt-5">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-control bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Explore videos
          </Link>
        </div>
      </div>
    );
  }

  const activeChannel = activeChannelId
    ? (channels.find((channel) => channel.id === activeChannelId) ?? null)
    : null;

  return (
    <div className="space-y-6">
      {/* YouTube-style top circular avatar filter strip */}
      <nav
        aria-label="Filter by subscribed channel"
        className="flex items-start gap-3 overflow-x-auto border-b border-white/[0.06] pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <Link
          href={buildSubscriptionsHref({ view: viewMode })}
          aria-current={activeChannelId === null ? "page" : undefined}
          className="group flex w-16 shrink-0 flex-col items-center gap-1.5 rounded-control p-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <span
            className={`flex h-12 w-12 items-center justify-center rounded-pill border transition ${
              activeChannelId === null
                ? "border-veyro-coral bg-veyro-coral text-white"
                : "border-white/10 bg-veyro-surface text-veyro-secondary group-hover:border-white/25 group-hover:text-white"
            }`}
          >
            <Users size={18} aria-hidden="true" />
          </span>
          <span
            className={`w-full truncate text-[11px] font-medium ${
              activeChannelId === null
                ? "text-white"
                : "text-veyro-muted group-hover:text-white"
            }`}
          >
            All
          </span>
        </Link>

        {channels.map((channel) => {
          const selected = channel.id === activeChannelId;
          const nextHref = buildSubscriptionsHref({
            channelId: selected ? null : channel.id,
            view: viewMode,
          });

          return (
            <Link
              key={channel.id}
              href={nextHref}
              aria-current={selected ? "page" : undefined}
              title={channel.channel_name}
              className="group flex w-16 shrink-0 flex-col items-center gap-1.5 rounded-control p-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <span
                className={`rounded-pill p-0.5 transition ${
                  selected
                    ? "ring-2 ring-veyro-coral"
                    : "ring-1 ring-transparent group-hover:ring-white/25"
                }`}
              >
                <Avatar
                  src={channel.avatar_url}
                  alt={`${channel.channel_name} avatar`}
                  name={channel.channel_name}
                  size="lg"
                  ring={!channel.avatar_url}
                />
              </span>
              <span
                className={`w-full truncate text-[11px] font-medium ${
                  selected
                    ? "text-white"
                    : "text-veyro-muted group-hover:text-white"
                }`}
              >
                {channel.channel_name}
              </span>
            </Link>
          );
        })}
      </nav>

      {/* Latest header + Manage + Grid/List toggle */}
      <section
        aria-label="Latest videos from subscribed channels"
        className="space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-white sm:text-2xl">
              {activeChannel
                ? `Latest · ${activeChannel.channel_name}`
                : "Latest"}
            </h1>

            {totalCount > 0 && (
              <span className="rounded-pill border border-white/10 bg-veyro-surface px-2.5 py-0.5 text-xs text-veyro-muted">
                {totalCount} {totalCount === 1 ? "video" : "videos"}
              </span>
            )}

            {activeChannel && (
              <Link
                href={buildSubscriptionsHref({ view: viewMode })}
                className="rounded-pill border border-white/10 px-2.5 py-0.5 text-xs font-medium text-veyro-coral transition hover:border-veyro-coral/40 hover:bg-veyro-coral/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                Show all
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2">
            <ManageSubscriptionsButton channels={channels} />

            <div
              role="group"
              aria-label="Layout view"
              className="inline-flex items-center rounded-pill border border-white/10 bg-veyro-surface p-0.5"
            >
              <Link
                href={buildSubscriptionsHref({
                  channelId: activeChannelId,
                  view: "grid",
                  page: currentPage,
                })}
                aria-label="Grid view"
                aria-current={viewMode === "grid" ? "page" : undefined}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-pill transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                  viewMode === "grid"
                    ? "bg-white text-veyro-bg"
                    : "text-veyro-muted hover:text-white"
                }`}
              >
                <LayoutGrid size={16} aria-hidden="true" />
              </Link>

              <Link
                href={buildSubscriptionsHref({
                  channelId: activeChannelId,
                  view: "list",
                  page: currentPage,
                })}
                aria-label="List view"
                aria-current={viewMode === "list" ? "page" : undefined}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-pill transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                  viewMode === "list"
                    ? "bg-white text-veyro-bg"
                    : "text-veyro-muted hover:text-white"
                }`}
              >
                <List size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {videos.length === 0 ? (
          <div className="space-y-4 text-center">
            <EmptyState
              icon={
                <Compass
                  size={24}
                  className="text-veyro-muted"
                  aria-hidden="true"
                />
              }
              title="No public videos yet"
              message={
                activeChannel
                  ? `${activeChannel.channel_name} has not published any public videos yet.`
                  : "The channels you follow haven't published any public videos yet."
              }
            />
            <Link
              href={
                activeChannel
                  ? buildSubscriptionsHref({ view: viewMode })
                  : "/"
              }
              className="inline-flex h-10 items-center justify-center rounded-control border border-white/10 bg-veyro-surface px-5 text-sm font-semibold text-white transition hover:bg-veyro-surface-alt"
            >
              {activeChannel ? "Show all subscribed channels" : "Browse Home feed"}
            </Link>
          </div>
        ) : viewMode === "list" ? (
          <div className="mx-auto max-w-4xl space-y-4">
            {videos.map((video) => (
              <SubscriptionListRow key={video.id} video={video} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-5 gap-y-8 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {videos.map((video) => (
              <VideoCard key={video.id} video={video} />
            ))}
          </div>
        )}
      </section>

      {totalPages > 1 && (
        <nav
          aria-label="Subscriptions pagination"
          className="flex items-center justify-between rounded-card border border-white/[0.07] bg-veyro-surface px-4 py-3 text-sm"
        >
          <span className="text-veyro-muted">
            Page {currentPage} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            {currentPage > 1 ? (
              <Link
                href={buildSubscriptionsHref({
                  channelId: activeChannelId,
                  view: viewMode,
                  page: currentPage - 1,
                })}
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
                href={buildSubscriptionsHref({
                  channelId: activeChannelId,
                  view: viewMode,
                  page: currentPage + 1,
                })}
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

export default function SubscriptionsPage(props: SubscriptionsPageProps) {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-[calc(4rem+env(safe-area-inset-bottom))] text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar
          subscriptionsSlot={
            <Suspense fallback={null}>
              <SidebarSubscriptions />
            </Suspense>
          }
          watchLaterBadgeSlot={
            <Suspense fallback={null}>
              <SidebarWatchLaterCount />
            </Suspense>
          }
        />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-container flex-1 px-4 py-5 sm:px-6 lg:px-8">
            <Suspense fallback={<SubscriptionsSkeleton />}>
              <SubscriptionsContent {...props} />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
