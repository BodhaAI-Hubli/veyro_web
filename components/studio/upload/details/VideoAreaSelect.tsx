"use client";

import { MapPin } from "lucide-react";
import { LAUNCH_CITY, LOCAL_AREAS } from "@/config/hubli-dharwad";

interface VideoAreaSelectProps {
  value: string | null;
  onChange: (value: string | null) => void;
  id?: string;
  label?: string;
  helperText?: string;
}

export default function VideoAreaSelect({
  value,
  onChange,
  id = "video-area-select",
  label = `Area in ${LAUNCH_CITY.nameEn} (optional)`,
  helperText = `Helps viewers across ${LAUNCH_CITY.nameEn} discover this video in Explore.`,
}: VideoAreaSelectProps) {
  return (
    <div className="space-y-2">
      <label
        htmlFor={id}
        className="flex items-center gap-1.5 text-sm font-medium text-white"
      >
        <MapPin className="h-3.5 w-3.5 text-veyro-gold" aria-hidden="true" />
        <span>{label}</span>
      </label>

      <select
        id={id}
        value={value ?? ""}
        onChange={(event) => {
          const next = event.target.value.trim();
          onChange(next ? next : null);
        }}
        className="h-10 w-full rounded-control border border-slate-700 bg-veyro-bg px-3 text-sm text-white outline-none transition focus:border-veyro-coral"
      >
        <option value="">All {LAUNCH_CITY.nameEn} / No specific area</option>
        {LOCAL_AREAS.map((area) => (
          <option key={area.slug} value={area.slug}>
            {area.nameEn} ({area.nameKn})
          </option>
        ))}
      </select>

      <p className="text-xs text-veyro-muted">{helperText}</p>
    </div>
  );
}
