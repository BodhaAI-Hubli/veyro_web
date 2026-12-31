import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Bell } from "lucide-react";
import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import NotificationsInbox from "@/components/notifications/NotificationsInbox";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { getNotifications } from "@/features/notifications/service";

export const metadata: Metadata = {
  title: "Notifications · VEYRO",
  description:
    "Stay updated on new uploads, comments, likes, and subscribers on VEYRO.",
};

function NotificationsSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-56 rounded-pill" />
      <Skeleton className="h-20 w-full rounded-card" />
      <Skeleton className="h-20 w-full rounded-card" />
      <Skeleton className="h-20 w-full rounded-card" />
    </div>
  );
}

async function NotificationsContent() {
  const result = await getNotifications({ filter: "all", limit: 30 });

  if (result.status === "unauthenticated") {
    return (
      <div className="rounded-card border border-white/10 bg-veyro-surface p-8 text-center">
        <EmptyState
          icon={<Bell size={24} className="text-veyro-muted" aria-hidden="true" />}
          title="Sign in to view notifications"
          message="Keep track of new uploads, comments, likes, and subscriber updates."
        />
        <Link
          href="/sign-in"
          className="mt-5 inline-flex min-h-10 items-center justify-center rounded-pill bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
        >
          Sign in
        </Link>
      </div>
    );
  }

  if (result.status === "no_profile") {
    return (
      <NotificationsInbox
        initialNotifications={[]}
        initialUnreadCount={0}
        initialFilter="all"
        initialHasMore={false}
      />
    );
  }

  if (result.status !== "ok") {
    return (
      <ErrorState
        title="Could not load notifications"
        message="There was a problem fetching your inbox. Please refresh to try again."
      />
    );
  }

  return (
    <NotificationsInbox
      initialNotifications={result.notifications}
      initialUnreadCount={result.unreadCount}
      initialFilter={result.filter}
      initialHasMore={result.hasMore}
    />
  );
}

export default function NotificationsPage() {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-[calc(4rem+env(safe-area-inset-bottom))] text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-6 sm:px-6">
            <header className="mb-6">
              <h1 className="text-2xl font-bold text-white">Notifications</h1>
              <p className="mt-1 text-sm text-veyro-muted">
                New uploads from channels you follow, comments, likes, and
                subscriber updates.
              </p>
            </header>

            <Suspense fallback={<NotificationsSkeleton />}>
              <NotificationsContent />
            </Suspense>
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
