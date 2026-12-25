import Link from "next/link";
import { ArrowRight, Compass, MapPin } from "lucide-react";
import VideoCard from "@/components/home/VideoCard";
import UseMyLocationButton from "@/components/local/UseMyLocationButton";
import { getRegionBySlug } from "@/config/regions";
import { isPublicHomeVideo, type GetLocalFeedResult } from "@/features/videos";

interface NearYouShelfProps {
  region: string | null;
  result: GetLocalFeedResult | null;
}

export default function NearYouShelf({ region, result }: NearYouShelfProps) {
  const district = getRegionBySlug(region);

  if (!district) {
    return (
      <section
        aria-label="Choose your Karnataka district"
        className="mb-7 rounded-card border border-white/[0.08] bg-veyro-surface/60 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-veyro-gold/15 text-veyro-gold">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-white">
                  Near you in Karnataka
                </h2>
                <span className="rounded-md border border-veyro-gold/30 bg-veyro-gold/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-veyro-gold">
                  LOCAL
                </span>
              </div>
              <p className="mt-0.5 text-xs text-veyro-muted sm:text-sm">
                Choose your district to surface creators from your district and neighbouring areas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <UseMyLocationButton compact />
            <Link
              href="/local"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-pill border border-white/15 bg-veyro-bg px-3.5 text-xs font-semibold text-white transition hover:border-veyro-coral hover:text-veyro-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Choose your district</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // Strictly non-Short ready public videos; max 3 cards per row on desktop.
  const videos = (result?.videos ?? [])
    .filter((item) => isPublicHomeVideo(item))
    .slice(0, 3);
  const loadError = result?.loadError ?? false;

  return (
    <section
      aria-label={`Happening in ${district.nameEn}`}
      className="mb-8"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h2 className="truncate text-lg font-bold text-white sm:text-xl">
            Happening in {district.nameEn}
          </h2>
          <span className="rounded-md border border-veyro-gold/30 bg-veyro-gold/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-veyro-gold">
            LOCAL
          </span>
          <span className="text-xs text-veyro-muted">{district.nameKn}</span>
        </div>

        <Link
          href={`/local?region=${encodeURIComponent(district.slug)}`}
          className="inline-flex min-h-10 items-center gap-1 rounded-pill px-2.5 text-xs font-semibold text-veyro-coral transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <span>See all</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {loadError && videos.length === 0 ? (
        <p className="rounded-control border border-veyro-coral/30 bg-veyro-coral/10 px-3.5 py-2.5 text-xs text-veyro-coral">
          Could not load local videos right now.
        </p>
      ) : videos.length === 0 ? (
        <div className="rounded-control border border-white/[0.06] bg-veyro-surface/40 px-4 py-4 text-xs text-veyro-muted">
          No videos tagged in {district.nameEn} yet. Creators can tag any district in Studio, or you can{" "}
          <Link
            href="/local"
            className="font-semibold text-veyro-coral hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            explore all districts on Local
          </Link>
          .
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((video, index) => (
              <VideoCard key={video.id} video={video} priority={index < 3} />
            ))}
          </div>

          {videos.length < 3 && (
            <p className="mt-3 rounded-control border border-white/[0.06] bg-veyro-surface/40 px-3.5 py-2.5 text-xs text-veyro-muted">
              More videos from {district.nameEn} will appear here as creators publish.{" "}
              <Link
                href="/local"
                className="font-semibold text-veyro-coral hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                Explore nearby districts
              </Link>
            </p>
          )}
        </>
      )}
    </section>
  );
}
