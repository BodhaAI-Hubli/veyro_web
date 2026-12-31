import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import Sidebar from "@/components/layout/Sidebar";
import { Skeleton } from "@/components/ui";

export default function NotificationsLoading() {
  return (
    <main className="flex min-h-screen flex-col bg-veyro-bg pb-[calc(4rem+env(safe-area-inset-bottom))] text-white lg:pb-0">
      <Header />

      <div className="flex flex-1">
        <Sidebar />

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-6 sm:px-6">
            <Skeleton className="h-8 w-44 rounded-control" />
            <Skeleton className="h-10 w-56 rounded-pill" />
            <Skeleton className="h-20 w-full rounded-card" />
            <Skeleton className="h-20 w-full rounded-card" />
            <Skeleton className="h-20 w-full rounded-card" />
          </div>

          <Footer />
        </section>
      </div>

      <MobileBottomNav />
    </main>
  );
}
