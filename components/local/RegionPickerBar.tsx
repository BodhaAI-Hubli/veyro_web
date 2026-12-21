"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Search, X } from "lucide-react";
import {
  KARNATAKA_DISTRICTS,
  getRegionBySlug,
  type KarnatakaDistrict,
} from "@/config/regions";
import {
  clearRegionCookieInBrowser,
  writeRegionCookieInBrowser,
} from "@/components/local/region-cookie";
import UseMyLocationButton from "@/components/local/UseMyLocationButton";

interface RegionPickerBarProps {
  selectedRegion: string | null;
  navigateOnSelect?: boolean;
}

export default function RegionPickerBar({
  selectedRegion,
  navigateOnSelect = true,
}: RegionPickerBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const activeDistrict = getRegionBySlug(selectedRegion);

  const orderedDistricts = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    const baseList: KarnatakaDistrict[] = [];
    const seen = new Set<string>();

    if (activeDistrict) {
      baseList.push(activeDistrict);
      seen.add(activeDistrict.slug);

      for (const neighborSlug of activeDistrict.neighbors) {
        const neighbor = getRegionBySlug(neighborSlug);
        if (neighbor && !seen.has(neighbor.slug)) {
          baseList.push(neighbor);
          seen.add(neighbor.slug);
        }
      }
    }

    for (const district of KARNATAKA_DISTRICTS) {
      if (!seen.has(district.slug)) {
        baseList.push(district);
        seen.add(district.slug);
      }
    }

    if (!normalized) {
      return baseList;
    }

    return baseList.filter(
      (district) =>
        district.nameEn.toLowerCase().includes(normalized) ||
        district.nameKn.toLowerCase().includes(normalized) ||
        district.slug.includes(normalized),
    );
  }, [activeDistrict, query]);

  function selectDistrict(slug: string) {
    writeRegionCookieInBrowser(slug);

    if (navigateOnSelect) {
      router.push(`/local?region=${encodeURIComponent(slug)}`);
    } else {
      router.refresh();
    }
  }

  function clearDistrict() {
    clearRegionCookieInBrowser();

    if (navigateOnSelect) {
      router.push("/local");
    } else {
      router.refresh();
    }
  }

  return (
    <section className="space-y-3 rounded-card border border-white/[0.08] bg-veyro-surface/75 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-veyro-coral/15 text-veyro-coral">
            <MapPin className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">
              {activeDistrict
                ? `${activeDistrict.nameEn} (${activeDistrict.nameKn})`
                : "Choose your Karnataka district"}
            </p>
            <p className="text-xs text-veyro-muted">
              {activeDistrict
                ? "Showing your district first, then neighbouring districts and Karnataka."
                : "Only the district slug is stored locally; GPS coordinates never leave your device."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <UseMyLocationButton
            compact
            navigateToLocal={navigateOnSelect}
            onRegionSelected={(slug) => {
              if (!navigateOnSelect) return;
              router.push(`/local?region=${encodeURIComponent(slug)}`);
            }}
          />

          {activeDistrict && (
            <button
              type="button"
              onClick={clearDistrict}
              className="inline-flex h-8 items-center gap-1 rounded-pill border border-white/10 bg-veyro-bg px-3 text-xs font-medium text-veyro-secondary transition hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      <div className="relative max-w-xs">
        <Search
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-veyro-muted"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search 31 Karnataka districts..."
          aria-label="Search Karnataka districts"
          className="h-9 w-full rounded-pill border border-white/10 bg-veyro-bg pl-9 pr-3 text-xs text-white placeholder:text-veyro-muted outline-none transition focus:border-veyro-coral"
        />
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {orderedDistricts.length === 0 ? (
          <p className="py-1 text-xs text-veyro-muted">
            No district matches &ldquo;{query.trim()}&rdquo;.
          </p>
        ) : (
          orderedDistricts.map((district) => {
            const isSelected = district.slug === activeDistrict?.slug;
            const isNeighbor = Boolean(
              activeDistrict?.neighbors.includes(district.slug),
            );

            return (
              <button
                key={district.slug}
                type="button"
                onClick={() => selectDistrict(district.slug)}
                aria-pressed={isSelected}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-pill border px-3 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                  isSelected
                    ? "border-veyro-coral bg-veyro-coral text-white"
                    : isNeighbor
                      ? "border-veyro-gold/30 bg-veyro-gold/10 text-veyro-gold hover:border-veyro-gold/60"
                      : "border-white/10 bg-veyro-bg text-veyro-secondary hover:border-white/25 hover:text-white"
                }`}
              >
                <span>{district.nameEn}</span>
                <span className="hidden text-[11px] opacity-80 sm:inline">
                  {district.nameKn}
                </span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
