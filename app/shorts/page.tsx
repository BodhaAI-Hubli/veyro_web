import type { Metadata } from "next";
import ShortsPageLayout from "@/components/shorts/ShortsPageLayout";

export const metadata: Metadata = {
  title: "Shorts · VEYRO",
  description: "Swipe through vertical Shorts from creators on VEYRO.",
};

type ShortsPageProps = {
  searchParams: Promise<{ v?: string | string[] }>;
};

export default function ShortsPage({ searchParams }: ShortsPageProps) {
  return (
<<<<<<< HEAD
    <ShortsPageLayout
      resolveInitialShortId={async () => {
        const resolved = await searchParams;
        const rawId = Array.isArray(resolved.v) ? resolved.v[0] : resolved.v;
        return rawId?.trim() || null;
      }}
    />
  );
}
=======
    <div className="flex h-[calc(100dvh-3.5rem)] items-center justify-center px-4 lg:h-[calc(100dvh-4rem)] lg:py-4">
      <Skeleton className="h-full w-full max-w-[420px] rounded-card" />
    </div>
  );
}

async function ShortsContent({ searchParams }: ShortsPageProps) {
  const resolved = await searchParams;
  const rawId = Array.isArray(resolved.v) ? resolved.v[0] : resolved.v;

  const result = await getPublicShorts({
    page: 1,
    pageSize: 8,
    initialShortId: rawId ?? null,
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
    />
  );
}

export default function ShortsPage(props: ShortsPageProps) {
  return (
    <main className="flex min-h-[100dvh] flex-col bg-veyro-bg text-white">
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
          <Suspense fallback={<ShortsSkeleton />}>
            <ShortsContent searchParams={props.searchParams} />
          </Suspense>
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
>>>>>>> feature/mobile-app-ui
