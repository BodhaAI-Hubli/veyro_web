"use client";

import { MapPin } from "lucide-react";
import { KARNATAKA_DISTRICTS } from "@/config/regions";

interface VideoRegionSelectProps {
  value: string | null;
  onChange: (value: string | null) => void;
  id?: string;
  label?: string;
  helperText?: string;
}

export default function VideoRegionSelect({
  value,
  onChange,
  id = "video-region-select",
  label = "District in Karnataka (optional)",
  helperText = "Helps viewers nearby discover this video on Home and Local.",
}: VideoRegionSelectProps) {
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
        <option value="">All Karnataka / No specific district</option>
        {KARNATAKA_DISTRICTS.map((district) => (
          <option key={district.slug} value={district.slug}>
            {district.nameEn} ({district.nameKn})
          </option>
        ))}
      </select>

      <p className="text-xs text-veyro-muted">{helperText}</p>
    </div>
  );
}
