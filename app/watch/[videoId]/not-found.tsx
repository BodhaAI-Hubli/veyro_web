import Link from "next/link";
import { VideoOff } from "lucide-react";
import Header from "@/components/layout/Header";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import { EmptyState } from "@/components/ui";

export default function WatchNotFound() {
  return (
    <main className="min-h-screen bg-veyro-bg pb-20 text-white lg:pb-8">
      <Header />

      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <EmptyState
          icon={
            <VideoOff
              size={24}
              className="text-veyro-muted"
              aria-hidden="true"
            />
          }
          title="Video unavailable"
          message="This video may be private, still processing, or no longer available."
        />

        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center rounded-control bg-gradient-to-r from-veyro-coral to-veyro-gold px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          Back to home feed
        </Link>
      </div>

      <MobileBottomNav />
    </main>
  );
}
