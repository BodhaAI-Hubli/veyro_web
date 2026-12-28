import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cookies } from "next/headers";
import { auth, currentUser } from "@clerk/nextjs/server";
import {
  ChevronRight,
  Clock,
  History,
  ListVideo,
  Settings,
  ThumbsUp,
  Video,
} from "lucide-react";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import SidebarSubscriptions from "@/components/layout/SidebarSubscriptions";
import SidebarWatchLaterCount from "@/components/layout/SidebarWatchLaterCount";
import {
  REGION_COOKIE_NAME,
  parseRegionCookie,
} from "@/components/local/region-cookie";
import { Avatar } from "@/components/ui";
import {
  YouPolicyLinksSection,
  YouPreferencesSection,
  YouSignOutControl,
} from "@/components/you/YouControls";
import YouHistoryRow from "@/components/you/YouHistoryRow";
import YouSignedOutView from "@/components/you/YouSignedOutView";
import {
  getCreatorVideos,
  getLikedVideos,
  getSavedVideos,
  getWatchHistory,
} from "@/features/videos/service";
import { YouSkeleton } from "./loading";

export const metadata: Metadata = {
  title: "You · VEYRO",
  description:
    "Your VEYRO account, watch history, Watch later, liked videos, and preferences.",
};

async function YouContent() {
  const { userId } = await auth();
  if (!userId) {
    return <YouSignedOutView />;
  }

  const [
    user,
    cookieStore,
    creatorResult,
    historyResult,
    savedResult,
    likedResult,
  ] = await Promise.all([
    currentUser(),
    cookies(),
    getCreatorVideos({ page: 1, pageSize: 1 }),
    getWatchHistory({ page: 1, pageSize: 10 }),
    getSavedVideos({ page: 1, pageSize: 1 }),
    getLikedVideos({ page: 1, pageSize: 1 }),
  ]);

  const rawRegionCookie = cookieStore.get(REGION_COOKIE_NAME)?.value;
  const regionSlug = rawRegionCookie
    ? parseRegionCookie(
        `${REGION_COOKIE_NAME}=${encodeURIComponent(rawRegionCookie)}`,
      )
    : null;

  const displayName =
    user?.fullName ||
    user?.username ||
    user?.firstName ||
    creatorResult.channel?.channel_name ||
    "VEYRO Creator";
  const handle = creatorResult.channel?.handle ?? user?.username ?? null;
  const channelHref = creatorResult.channel?.handle
    ? `/channel/${encodeURIComponent(creatorResult.channel.handle)}`
    : null;
  const avatarUrl = user?.imageUrl ?? creatorResult.channel?.avatar_url ?? null;

  const watchLaterCount =
    savedResult.status === "ok" && savedResult.totalCount > 0
      ? savedResult.totalCount
      : 0;
  const likedCount =
    likedResult.status === "ok" && likedResult.totalCount > 0
      ? likedResult.totalCount
      : 0;

  const libraryLinks = [
    {
      label: "Your videos",
      href: "/studio/videos",
      icon: Video,
      count: 0,
    },
    {
      label: "Watch later",
      href: "/library",
      icon: Clock,
      count: watchLaterCount,
    },
    {
      label: "Liked videos",
      href: "/library/liked",
      icon: ThumbsUp,
      count: likedCount,
    },
    {
      label: "History",
      href: "/history",
      icon: History,
      count: 0,
    },
    {
      label: "Subscriptions",
      href: "/subscriptions",
      icon: ListVideo,
      count: 0,
    },
  ] as const;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* (a) Profile block */}
      <section className="flex flex-wrap items-center gap-3.5 rounded-card border border-white/[0.08] bg-veyro-surface p-4">
        <Avatar
          src={avatarUrl}
          alt={displayName}
          name={displayName}
          size="lg"
          ring
        />

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold text-white">
            {displayName}
          </h1>
          {handle && (
            <p className="truncate text-xs text-veyro-muted">@{handle}</p>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {channelHref && (
              <Link
                href={channelHref}
                className="inline-flex min-h-9 items-center rounded-pill bg-veyro-bg px-3.5 text-xs font-semibold text-white transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                View channel
              </Link>
            )}
            <Link
              href="/profile"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-pill border border-white/15 bg-transparent px-3.5 text-xs font-semibold text-veyro-secondary transition hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Settings size={13} aria-hidden="true" />
              <span>Manage account</span>
            </Link>
          </div>
        </div>
      </section>

      {/* (b) Recent Watch History horizontal strip */}
      {historyResult.status === "ok" && (
        <YouHistoryRow
          items={historyResult.items}
          paused={Boolean(historyResult.watchHistoryPaused)}
        />
      )}

      {/* (c) Library & Studio links in required order */}
      <nav
        aria-label="Your library"
        className="divide-y divide-white/[0.08] overflow-hidden rounded-card border border-white/[0.08] bg-veyro-surface"
      >
        {libraryLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-14 items-center gap-3 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral"
            >
              <Icon
                size={19}
                className="shrink-0 text-veyro-muted"
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {item.count > 0 && (
                <span className="rounded-pill bg-veyro-bg px-2.5 py-0.5 text-xs font-semibold tabular-nums text-veyro-secondary">
                  {item.count}
                </span>
              )}
              <ChevronRight
                size={16}
                className="shrink-0 text-veyro-muted"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </nav>

      {/* (d) Language, Data Saver, District, Policy links, Sign out */}
      <YouPreferencesSection showDistrict initialRegionSlug={regionSlug} />
      <YouPolicyLinksSection />
      <YouSignOutControl />
    </div>
  );
}

export default function YouPage() {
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
          <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 sm:px-6">
            <Suspense fallback={<YouSkeleton />}>
              <YouContent />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
