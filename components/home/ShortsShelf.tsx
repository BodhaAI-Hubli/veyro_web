import Image from "next/image";
import Link from "next/link";
import { Clapperboard, Play } from "lucide-react";
import {
  formatDurationBadge,
  formatViews,
  isUuid,
  type FeedVideo,
} from "@/features/videos";

export default function ShortsShelf({ shorts }: { shorts: FeedVideo[] }) {
  const validShorts = shorts.filter((item) => isUuid(item.id)).slice(0, 6);
  if (validShorts.length === 0) {
    return null;
  }

  return (
    <section aria-label="Veyro Shorts" className="my-8 border-t border-white/[0.06] pt-7">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white">
          <Clapperboard size={18} className="text-[#FF4757]" aria-hidden="true" />
          <span>Veyro Shorts</span>
        </h2>

        <Link
          href="/shorts"
          className="text-xs font-semibold text-[#FF4757] transition hover:text-[#FFA502] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757]"
        >
          View all
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {validShorts.map((item) => {
          const durationLabel = formatDurationBadge(item.duration_seconds);

          return (
            <Link
              key={item.id}
              href={`/shorts?v=${encodeURIComponent(item.id)}`}
              aria-label={`Watch Short: ${item.title}`}
              className="group min-w-0 rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757]"
            >
              <div className="relative aspect-[9/16] overflow-hidden rounded-card border border-white/[0.07] bg-[#1E293B]">
                {item.thumbnail_url ? (
                  <Image
                    src={item.thumbnail_url}
                    alt={`${item.title} thumbnail`}
                    fill
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 210px"
                    unoptimized
                    className="object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1E293B] via-[#111827] to-[#0B0F19]">
                    <Play
                      size={22}
                      fill="currentColor"
                      className="text-white/85"
                      aria-hidden="true"
                    />
                  </div>
                )}

                {durationLabel && (
                  <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white">
                    {durationLabel}
                  </span>
                )}
              </div>

              <h3 className="mt-2 line-clamp-2 text-xs font-semibold leading-4 text-white transition group-hover:text-white/90">
                {item.title}
              </h3>

              <p className="mt-1 text-[11px] text-[#94A3B8]">
                {formatViews(item.view_count)}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
