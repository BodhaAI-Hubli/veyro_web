import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Compass, ListVideo } from "lucide-react";
import VideoCard from "@/components/home/VideoCard";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import Footer from "@/components/layout/Footer";
import { Avatar, EmptyState, ErrorState, Skeleton, VideoGridSkeleton } from "@/components/ui";
import { getUserSubscriptionsFeed } from "@/features/channels/service";
import { formatSubscribers } from "@/features/videos";

export const metadata: Metadata = {
  title: "Subscriptions · VEYRO",
  description: "Latest videos from the channels you follow on VEYRO.",
};

type SubscriptionsPageProps = {
  searchParams: Promise<{ page?: string }>;
};

function parsePageParam(rawPage: string | undefined): number {
  const parsed = Number.parseInt(rawPage ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function SubscriptionsSkeleton() {
  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="flex gap-3 overflow-hidden">
        <Skeleton className="h-24 w-48 shrink-0 rounded-card" />
        <Skeleton className="h-24 w-48 shrink-0 rounded-card" />
        <Skeleton className="h-24 w-48 shrink-0 rounded-card" />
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
  const result = await getUserSubscriptionsFeed({ page, pageSize: 12 });

  if (result.status === "unauthenticated") {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <EmptyState
          icon={<ListVideo size={24} className="text-veyro-muted" aria-hidden="true" />}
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

  const { channels, videos, totalCount, page: currentPage, totalPages } = result;

  if (channels.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-10 text-center">
        <EmptyState
          icon={<Compass size={24} className="text-veyro-muted" aria-hidden="true" />}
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

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-white">Subscriptions</h1>
        <p className="mt-1 text-sm text-veyro-muted">
          Following {channels.length} {channels.length === 1 ? "channel" : "channels"}
        </p>
      </header>

      <section aria-label="Subscribed channels" className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-veyro-muted">
          Channels
        </h2>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {channels.map((channel) => (
            <Link
              key={channel.id}
              href={`/channel/${encodeURIComponent(channel.handle)}`}
              className="flex w-56 shrink-0 items-center gap-3 rounded-card border border-white/[0.07] bg-veyro-surface p-3.5 transition hover:border-white/20 hover:bg-veyro-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Avatar
                src={channel.avatar_url}
                alt={`${channel.channel_name} avatar`}
                name={channel.channel_name}
                size="md"
                ring={!channel.avatar_url}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {channel.channel_name}
                </p>
                <p className="truncate text-xs text-veyro-muted">
                  @{channel.handle}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-veyro-secondary">
                  {formatSubscribers(channel.subscriber_count)}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section aria-label="Latest videos from subscribed channels" className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-white">Latest</h2>
          {totalCount > 0 && (
            <span className="text-xs text-veyro-muted">
              {totalCount} {totalCount === 1 ? "video" : "videos"}
            </span>
          )}
        </div>

        {videos.length === 0 ? (
          <div className="space-y-4 text-center">
            <EmptyState
              icon={<Compass size={24} className="text-veyro-muted" aria-hidden="true" />}
              title="No public videos yet"
              message="The channels you follow haven't published any public videos yet."
            />
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-control border border-white/10 bg-veyro-surface px-5 text-sm font-semibold text-white transition hover:bg-veyro-surface-alt"
            >
              Browse Home feed
            </Link>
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
                href={`/subscriptions?page=${currentPage - 1}`}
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
                href={`/subscriptions?page=${currentPage + 1}`}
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
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-20 text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar />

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
