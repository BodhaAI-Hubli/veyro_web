import Link from "next/link";
import { ArrowRight, Compass, MapPin } from "lucide-react";
import VideoCard from "@/components/home/VideoCard";
import UseMyLocationButton from "@/components/local/UseMyLocationButton";
import { getRegionBySlug } from "@/config/regions";
import type { GetLocalFeedResult, LocalFeedTier } from "@/features/videos";

interface NearYouShelfProps {
  region: string | null;
  result: GetLocalFeedResult | null;
}

const TIER_LABELS: Record<LocalFeedTier, string> = {
  district: "Your district",
  neighbor: "Nearby district",
  karnataka: "Karnataka",
};

export default function NearYouShelf({ region, result }: NearYouShelfProps) {
  const district = getRegionBySlug(region);

  if (!district) {
    return (
      <section
        aria-label="Choose your Karnataka district"
        className="mb-6 rounded-card border border-white/[0.08] bg-gradient-to-r from-veyro-surface via-veyro-surface to-veyro-gold/5 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-veyro-gold/15 text-veyro-gold">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white">
                Near you in Karnataka
              </h2>
              <p className="mt-0.5 text-xs text-veyro-muted sm:text-sm">
                Choose your district to surface creators from your district and neighbouring areas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <UseMyLocationButton compact />
            <Link
              href="/local"
              className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-white/15 bg-veyro-bg px-3.5 text-xs font-semibold text-white transition hover:border-veyro-coral hover:text-veyro-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Choose your district</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const videos = result?.videos ?? [];
  const loadError = result?.loadError ?? false;

  return (
    <section
      aria-label={`Near you in ${district.nameEn}`}
      className="mb-8 rounded-card border border-white/[0.08] bg-veyro-surface/50 p-4 sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-veyro-coral/15 text-veyro-coral">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-white sm:text-lg">
              Near you · {district.nameEn}
            </h2>
            <p className="text-xs text-veyro-muted">{district.nameKn}</p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium">
          <Link
            href="/local"
            className="text-veyro-muted transition hover:text-white"
          >
            Change district
          </Link>
          <Link
            href={`/local?region=${encodeURIComponent(district.slug)}`}
            className="inline-flex items-center gap-1 text-veyro-coral hover:underline"
          >
            <span>Open Local</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {loadError && videos.length === 0 ? (
        <p className="rounded-control border border-veyro-coral/30 bg-veyro-coral/10 px-3.5 py-2.5 text-xs text-veyro-coral">
          Could not load local videos right now.
        </p>
      ) : videos.length === 0 ? (
        <div className="rounded-control border border-white/[0.06] bg-veyro-bg/60 px-4 py-4 text-xs text-veyro-muted">
          No videos tagged with a Karnataka district yet. Creators can tag any district in Studio or during upload.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {videos.map((video) => (
            <div key={video.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span
                  className={`rounded-pill px-2 py-0.5 font-medium ${
                    video.localTier === "district"
                      ? "bg-veyro-coral/15 text-veyro-coral"
                      : video.localTier === "neighbor"
                        ? "bg-veyro-gold/15 text-veyro-gold"
                        : "bg-white/10 text-veyro-secondary"
                  }`}
                >
                  {TIER_LABELS[video.localTier]}
                </span>
              </div>
              <VideoCard video={video} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
