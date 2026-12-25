"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronDown, MapPin } from "lucide-react";
import { getRegionBySlug } from "@/config/regions";
import {
  REGION_CHANGE_EVENT,
  parseRegionCookie,
} from "@/components/local/region-cookie";

function subscribeRegion(onStoreChange: () => void) {
  window.addEventListener(REGION_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener(REGION_CHANGE_EVENT, onStoreChange);
  };
}

function getClientRegionSnapshot(): string | null {
  return parseRegionCookie(document.cookie);
}

function getServerRegionSnapshot(): string | null {
  return null;
}

export default function HeaderRegionChip() {
  const regionSlug = useSyncExternalStore(
    subscribeRegion,
    getClientRegionSnapshot,
    getServerRegionSnapshot,
  );
  const district = getRegionBySlug(regionSlug);

  return (
    <Link
      href={
        district
          ? `/local?region=${encodeURIComponent(district.slug)}`
          : "/local"
      }
      aria-label={
        district
          ? `Local feed for ${district.nameEn}`
          : "Browse local Karnataka videos"
      }
      className="inline-flex min-h-10 max-w-[140px] shrink-0 items-center gap-1.5 rounded-pill px-2.5 text-xs font-medium text-veyro-secondary transition hover:bg-veyro-surface/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral sm:max-w-[175px]"
    >
      <MapPin className="h-3.5 w-3.5 shrink-0 text-veyro-gold" aria-hidden="true" />
      <span className="truncate">{district ? district.nameEn : "Local"}</span>
      <ChevronDown className="h-3.5 w-3.5 shrink-0 text-veyro-muted" aria-hidden="true" />
    </Link>
  );
}
