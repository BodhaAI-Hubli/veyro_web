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
    <section
      aria-label="Veyro Shorts"
      className="my-8 border-t border-white/[0.06] pt-7"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-white sm:text-xl">
          <Clapperboard
            size={18}
            className="text-veyro-coral"
            aria-hidden="true"
          />
          <span>Veyro Shorts</span>
        </h2>

        <Link
          href="/shorts"
          className="inline-flex min-h-10 items-center rounded-pill px-2.5 text-xs font-semibold text-veyro-coral transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          View all
        </Link>
      </div>

      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:px-0 xl:grid-cols-6 [&::-webkit-scrollbar]:hidden">
        {validShorts.map((item) => {
          const durationLabel = formatDurationBadge(item.duration_seconds);

          return (
            <Link
              key={item.id}
              href={`/shorts?v=${encodeURIComponent(item.id)}`}
              aria-label={`Watch Short: ${item.title}`}
              className="group w-36 shrink-0 rounded-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral lg:w-auto"
            >
              <div className="relative aspect-[9/16] overflow-hidden rounded-card border border-white/[0.07] bg-veyro-surface">
                {item.thumbnail_url ? (
                  <Image
                    src={item.thumbnail_url}
                    alt={`${item.title} thumbnail`}
                    fill
                    loading="lazy"
                    sizes="(max-width: 639px) 46vw, (max-width: 1023px) 24vw, 200px"
                    className="object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-bg">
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

              <p className="mt-1 text-[11px] text-veyro-muted">
                {formatViews(item.view_count)}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
