import Link from "next/link";
import { ArrowRight, Compass, MapPin } from "lucide-react";
import VideoCard from "@/components/home/VideoCard";
import UseMyLocationButton from "@/components/local/UseMyLocationButton";
import { getRegionBySlug } from "@/config/regions";
import type { GetLocalFeedResult } from "@/features/videos";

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
        className="mb-7 rounded-card border border-white/[0.08] bg-[#1E293B]/60 p-4 sm:p-5"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-[#FFA502]/15 text-[#FFA502]">
              <MapPin className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-white">
                  Near you in Karnataka
                </h2>
                <span className="rounded-md border border-[#FFA502]/30 bg-[#FFA502]/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#FFA502]">
                  LOCAL
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#94A3B8] sm:text-sm">
                Choose your district to surface creators from your district and neighbouring areas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <UseMyLocationButton compact />
            <Link
              href="/local"
              className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-white/15 bg-[#0B0F19] px-3.5 text-xs font-semibold text-white transition hover:border-[#FF4757] hover:text-[#FF4757] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4757]"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Choose your district</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  // Keep the 16:9 regional shelf strictly for regular horizontal videos; Shorts live in Veyro Shorts below.
  const videos = (result?.videos ?? [])
    .filter((item) => !item.is_short)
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
          <span className="rounded-md border border-[#FFA502]/30 bg-[#FFA502]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FFA502]">
            LOCAL
          </span>
          <span className="text-xs text-[#94A3B8]">{district.nameKn}</span>
        </div>

        <div className="flex items-center gap-3 text-xs font-medium">
          <Link
            href="/local"
            className="text-[#94A3B8] transition hover:text-white"
          >
            Change district
          </Link>
          <Link
            href={`/local?region=${encodeURIComponent(district.slug)}`}
            className="inline-flex items-center gap-1 font-semibold text-[#FF4757] hover:underline"
          >
            <span>Open Local</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {loadError && videos.length === 0 ? (
        <p className="rounded-control border border-[#FF4757]/30 bg-[#FF4757]/10 px-3.5 py-2.5 text-xs text-[#FF4757]">
          Could not load local videos right now.
        </p>
      ) : videos.length === 0 ? (
        <div className="rounded-control border border-white/[0.06] bg-[#1E293B]/40 px-4 py-4 text-xs text-[#94A3B8]">
          No videos tagged in {district.nameEn} yet. Creators can tag any district in Studio or during upload.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-5 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {videos.map((video) => (
            <VideoCard key={video.id} video={video} />
          ))}
        </div>
      )}
    </section>
  );
}
