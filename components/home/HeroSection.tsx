import Link from "next/link";
import { Compass, Play } from "lucide-react";

export default function HeroSection() {
  return (
    <section className="relative mb-8 overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#1E293B] via-[#282139] to-[#3A202D] p-6 sm:p-9">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-[#FF4757]/15 blur-3xl"
      />

      <div className="relative max-w-2xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-1.5 text-xs font-medium text-[#FFA502]">
          <Compass size={14} />
          Made for Indian creators
        </span>

        <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
          Watch what moves you.
          <span className="mt-1 block bg-gradient-to-r from-[#FF4757] to-[#FFA502] bg-clip-text text-transparent">
            Create what inspires.
          </span>
        </h1>

        <p className="mt-4 max-w-xl text-sm leading-6 text-[#CBD5E1] sm:text-base">
          Discover regional stories, fresh ideas, and talented creators. Find
          your community on VEYRO.
        </p>

        <Link
          href="#video-discovery"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF4757] to-[#FFA502] px-5 py-3 text-sm font-semibold text-white transition hover:brightness-110"
        >
          <Play size={17} fill="currentColor" />
          Explore videos
        </Link>
      </div>
    </section>
  );
}
