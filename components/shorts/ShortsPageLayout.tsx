import { Suspense } from "react";
import { cookies } from "next/headers";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import SidebarSubscriptions from "@/components/layout/SidebarSubscriptions";
import SidebarWatchLaterCount from "@/components/layout/SidebarWatchLaterCount";
import {
  REGION_COOKIE_NAME,
  parseRegionCookie,
} from "@/components/local/region-cookie";
import ShortsPlayerShell from "@/components/shorts/ShortsPlayerShell";
import { ErrorState, Skeleton } from "@/components/ui";
import { getPublicShorts } from "@/features/videos/service";

export function ShortsStageSkeleton() {
  return (
    <div className="flex h-[calc(100dvh-8rem)] items-center justify-center gap-4 px-4 lg:h-[calc(100dvh-4rem)] lg:py-4">
      <Skeleton className="h-full w-full max-w-[420px] rounded-card md:aspect-[9/16] md:w-auto" />
      <div className="hidden flex-col gap-3 self-end pb-4 md:flex">
        <Skeleton className="h-11 w-11 rounded-pill" />
        <Skeleton className="h-11 w-11 rounded-pill" />
        <Skeleton className="h-11 w-11 rounded-pill" />
        <Skeleton className="h-11 w-11 rounded-pill" />
      </div>
    </div>
  );
}

async function ShortsContent({
  resolveInitialShortId,
}: {
  resolveInitialShortId: () => Promise<string | null>;
}) {
  const [initialShortId, cookieStore] = await Promise.all([
    resolveInitialShortId(),
    cookies(),
  ]);

  const rawRegionCookie = cookieStore.get(REGION_COOKIE_NAME)?.value;
  const regionSlug = rawRegionCookie
    ? parseRegionCookie(
        `${REGION_COOKIE_NAME}=${encodeURIComponent(rawRegionCookie)}`,
      )
    : null;

  const result = await getPublicShorts({
    page: 1,
    pageSize: 8,
    initialShortId,
    region: regionSlug,
  });

  if (result.status !== "ok") {
    return (
      <div className="mx-auto max-w-lg px-4 py-16">
        <ErrorState
          title="Could not load Shorts"
          message="There was a problem loading the Shorts feed. Please try again."
        />
      </div>
    );
  }

  return (
    <ShortsPlayerShell
      initialShorts={result.shorts}
      initialPage={result.page}
      initialHasMore={result.hasMore}
      isSignedIn={result.isSignedIn}
      viewerRegion={regionSlug}
    />
  );
}

export default function ShortsPageLayout({
  resolveInitialShortId,
}: {
  resolveInitialShortId: () => Promise<string | null>;
}) {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-veyro-bg pb-16 text-white lg:pb-0">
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

        <section className="min-w-0 flex-1">
          <Suspense fallback={<ShortsStageSkeleton />}>
            <ShortsContent resolveInitialShortId={resolveInitialShortId} />
          </Suspense>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
