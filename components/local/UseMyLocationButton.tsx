"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed, Loader2 } from "lucide-react";
import { findNearestKarnatakaDistrict } from "@/config/regions";
import { writeRegionCookieInBrowser } from "@/components/local/region-cookie";

interface UseMyLocationButtonProps {
  onRegionSelected?: (slug: string) => void;
  navigateToLocal?: boolean;
  compact?: boolean;
  className?: string;
}

export default function UseMyLocationButton({
  onRegionSelected,
  navigateToLocal = false,
  compact = false,
  className = "",
}: UseMyLocationButtonProps) {
  const router = useRouter();
  const [locating, setLocating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function handleClick() {
    setErrorMessage(null);

    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setErrorMessage("Location access is unavailable in this browser.");
      return;
    }

    setLocating(true);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nearest = findNearestKarnatakaDistrict(
          position.coords.latitude,
          position.coords.longitude,
        );

        if (!nearest) {
          setLocating(false);
          setErrorMessage("Could not match your location to a Karnataka district.");
          return;
        }

        writeRegionCookieInBrowser(nearest.slug);
        setLocating(false);

        if (onRegionSelected) {
          onRegionSelected(nearest.slug);
        }

        if (navigateToLocal) {
          router.push(`/local?region=${encodeURIComponent(nearest.slug)}`);
        } else {
          router.refresh();
        }
      },
      (geoError) => {
        setLocating(false);
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setErrorMessage("Location permission denied. Pick a district manually.");
          return;
        }
        if (geoError.code === geoError.TIMEOUT) {
          setErrorMessage("Location request timed out. Pick a district manually.");
          return;
        }
        setErrorMessage("Could not detect your location. Pick a district manually.");
      },
      {
        enableHighAccuracy: false,
        timeout: 10_000,
        maximumAge: 300_000,
      },
    );
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleClick}
        disabled={locating}
        className={`inline-flex items-center justify-center gap-1.5 rounded-pill border border-veyro-gold/35 bg-veyro-gold/10 font-medium text-veyro-gold transition hover:border-veyro-gold/60 hover:bg-veyro-gold/20 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
          compact ? "h-8 px-3 text-xs" : "h-9 px-3.5 text-xs sm:text-sm"
        } ${className}`}
      >
        {locating ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <LocateFixed className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{locating ? "Finding district..." : "Use my location"}</span>
      </button>

      {errorMessage && (
        <p role="status" className="text-[11px] text-veyro-coral">
          {errorMessage}
        </p>
      )}
    </div>
  );
}
