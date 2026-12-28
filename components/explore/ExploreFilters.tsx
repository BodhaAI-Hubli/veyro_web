import Link from "next/link";
import { MapPin } from "lucide-react";
import {
  CREATOR_CATEGORIES,
  LAUNCH_CITY,
  LOCAL_AREAS,
} from "@/config/hubli-dharwad";

function buildExploreHref(options: {
  categorySlug: string | null;
  areaSlug: string | null;
}): string {
  const params = new URLSearchParams();
  if (options.categorySlug) {
    params.set("category", options.categorySlug);
  }
  if (options.areaSlug) {
    params.set("area", options.areaSlug);
  }
  const qs = params.toString();
  return qs ? `/explore?${qs}` : "/explore";
}

export default function ExploreFilters({
  activeCategorySlug,
  activeAreaSlug,
}: {
  activeCategorySlug: string | null;
  activeAreaSlug: string | null;
}) {
  return (
    <div className="space-y-4">
      {/* Category pills */}
      <nav
        aria-label="Explore categories"
        className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        <Link
          href={buildExploreHref({
            categorySlug: null,
            areaSlug: activeAreaSlug,
          })}
          aria-current={!activeCategorySlug ? "true" : undefined}
          className={`inline-flex h-9 min-h-9 shrink-0 items-center rounded-lg border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
            !activeCategorySlug
              ? "border-transparent bg-veyro-coral text-white"
              : "border-white/[0.08] bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
          }`}
        >
          All categories
        </Link>

        {CREATOR_CATEGORIES.map((category) => {
          const active = activeCategorySlug === category.slug;
          return (
            <Link
              key={category.slug}
              href={buildExploreHref({
                categorySlug: category.slug,
                areaSlug: activeAreaSlug,
              })}
              aria-current={active ? "true" : undefined}
              className={`inline-flex h-9 min-h-9 shrink-0 items-center rounded-lg border px-3.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                active
                  ? "border-transparent bg-veyro-coral font-semibold text-white"
                  : "border-white/[0.08] bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
              }`}
            >
              {category.label}
            </Link>
          );
        })}
      </nav>

      {/* Area pills (Hubballi, Dharwad, neighborhoods, nearby taluks) */}
      <nav
        aria-label={`Explore ${LAUNCH_CITY.nameEn} areas`}
        className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden"
      >
        <Link
          href={buildExploreHref({
            categorySlug: activeCategorySlug,
            areaSlug: null,
          })}
          aria-current={!activeAreaSlug ? "true" : undefined}
          className={`inline-flex h-9 min-h-9 shrink-0 items-center gap-1.5 rounded-pill border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
            !activeAreaSlug
              ? "border-veyro-gold/50 bg-veyro-gold/20 text-veyro-gold"
              : "border-white/[0.08] bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
          }`}
        >
          <MapPin size={13} aria-hidden="true" />
          <span>All {LAUNCH_CITY.nameEn}</span>
        </Link>

        {LOCAL_AREAS.map((area) => {
          const active = activeAreaSlug === area.slug;
          return (
            <Link
              key={area.slug}
              href={buildExploreHref({
                categorySlug: activeCategorySlug,
                areaSlug: area.slug,
              })}
              aria-current={active ? "true" : undefined}
              className={`inline-flex h-9 min-h-9 shrink-0 items-center rounded-pill border px-3.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                active
                  ? "border-veyro-gold/50 bg-veyro-gold/20 font-semibold text-veyro-gold"
                  : "border-white/[0.08] bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
              }`}
            >
              {area.nameEn}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
