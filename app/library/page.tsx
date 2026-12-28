import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, Clock, Compass } from "lucide-react";
import VideoCard from "@/components/home/VideoCard";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import SidebarSubscriptions from "@/components/layout/SidebarSubscriptions";
import SidebarWatchLaterCount from "@/components/layout/SidebarWatchLaterCount";
import LibraryTabs from "@/components/library/LibraryTabs";
import RemoveSavedButton from "@/components/library/RemoveSavedButton";
import { EmptyState, ErrorState, Skeleton, TimeAgo, VideoGridSkeleton } from "@/components/ui";
import { formatFixedUtcDate } from "@/features/videos";
import { getSavedVideos } from "@/features/videos/service";

export const metadata: Metadata = {
  title: "Watch later · Library · VEYRO",
  description: "Your saved Watch later videos on VEYRO.",
};

type LibraryPageProps = {
  searchParams?: Promise<{ page?: string | string[] }>;
};

function parsePageParam(raw?: string | string[]): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const parsed = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function LibrarySkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="h-4 w-72" />
      </div>
      <VideoGridSkeleton count={6} />
    </div>
  );
}

async function LibraryContent({ searchParams }: LibraryPageProps) {
  const resolved = searchParams ? await searchParams : undefined;
  const page = parsePageParam(resolved?.page);
  const result = await getSavedVideos({ page, pageSize: 20 });

  if (result.status === "unauthenticated") {
    return (
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Library · Watch later
          </h1>
          <p className="text-xs text-veyro-muted sm:text-sm">
            Save videos while watching and pick up your Watch later list here.
          </p>
        </header>

        <LibraryTabs activeTab="saved" />

        <div className="rounded-card border border-white/[0.08] bg-veyro-surface p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-pill bg-veyro-coral/15 text-veyro-coral">
            <Clock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-white">
            Sign in to view Watch later
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-veyro-muted">
            Your saved Watch later list and Liked videos follow your VEYRO account across devices.
          </p>
          <Link
            href="/sign-in?redirect_url=%2Flibrary"
            className="mt-5 inline-flex min-h-10 items-center justify-center rounded-pill bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="space-y-6">
        <header>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Library · Watch later
          </h1>
        </header>
        <LibraryTabs activeTab="saved" />
        <ErrorState
          title="Could not load Watch later"
          message="There was an error fetching your saved videos. Please refresh to try again."
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Library · Watch later
          </h1>
          <p className="mt-0.5 text-xs text-veyro-muted sm:text-sm">
            {result.totalCount} saved {result.totalCount === 1 ? "video" : "videos"} (up to 500)
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white transition hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <Compass size={14} aria-hidden="true" />
          <span>Explore home</span>
        </Link>
      </header>

      <LibraryTabs activeTab="saved" />

      {result.items.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            icon={<Clock className="h-6 w-6 text-veyro-muted" aria-hidden="true" />}
            title="No videos in Watch later"
            message="Tap Save on any video watch page to keep it ready for later."
          />
          <div className="flex justify-center">
            <Link
              href="/"
              className="inline-flex min-h-10 items-center justify-center rounded-pill bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
            >
              Browse videos
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((video, index) => (
            <div key={video.id} className="space-y-2.5">
              <VideoCard video={video} priority={index < 3} />
              <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2">
                <p className="text-xs text-veyro-muted">
                  Saved{" "}
                  {formatFixedUtcDate(video.saved_at) ? (
                    <TimeAgo dateTime={video.saved_at} />
                  ) : (
                    "recently"
                  )}
                </p>
                <RemoveSavedButton videoId={video.id} videoTitle={video.title} />
              </div>
            </div>
          ))}
        </div>
      )}

      {result.totalPages > 1 && (
        <nav
          aria-label="Watch later pagination"
          className="flex items-center justify-between rounded-card border border-white/[0.08] bg-veyro-surface px-4 py-3 text-sm"
        >
          <span className="text-xs text-veyro-muted">
            Page {result.page} of {result.totalPages}
          </span>

          <div className="flex items-center gap-2">
            {result.page > 1 ? (
              <Link
                href={`/library?page=${result.page - 1}`}
                className="inline-flex min-h-10 items-center gap-1 rounded-control border border-white/10 bg-veyro-surface-alt px-3 text-xs font-medium text-white hover:border-white/25"
              >
                <ChevronLeft size={16} aria-hidden="true" />
                <span>Previous</span>
              </Link>
            ) : (
              <span className="inline-flex min-h-10 items-center gap-1 rounded-control border border-white/5 px-3 text-xs font-medium text-slate-600">
                <ChevronLeft size={16} aria-hidden="true" />
                <span>Previous</span>
              </span>
            )}

            {result.page < result.totalPages ? (
              <Link
                href={`/library?page=${result.page + 1}`}
                className="inline-flex min-h-10 items-center gap-1 rounded-control border border-white/10 bg-veyro-surface-alt px-3 text-xs font-medium text-white hover:border-white/25"
              >
                <span>Next</span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            ) : (
              <span className="inline-flex min-h-10 items-center gap-1 rounded-control border border-white/5 px-3 text-xs font-medium text-slate-600">
                <span>Next</span>
                <ChevronRight size={16} aria-hidden="true" />
              </span>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}

export default function LibraryPage(props: LibraryPageProps) {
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
            <Suspense fallback={<LibrarySkeleton />}>
              <LibraryContent {...props} />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
