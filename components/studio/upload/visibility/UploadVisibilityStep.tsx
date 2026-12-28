"use client";

import Link from "next/link";
import type { VideoVisibility } from "../types";

interface UploadVisibilityStepProps {
  value: VideoVisibility;
  onChange: (value: VideoVisibility) => void;
  rightsConfirmed?: boolean;
  onRightsConfirmedChange?: (confirmed: boolean) => void;
}

const VISIBILITY_OPTIONS: {
  value: VideoVisibility;
  title: string;
  description: string;
  icon: string;
}[] = [
  {
    value: "private",
    title: "Private",
    description:
      "Only you can watch this video. It will not appear publicly on VEYRO.",
    icon: "🔒",
  },
  {
    value: "unlisted",
    title: "Unlisted",
    description:
      "Anyone with the video link can watch it, but it will not appear in public discovery.",
    icon: "🔗",
  },
  {
    value: "public",
    title: "Public",
    description: "Everyone can watch and discover your video on VEYRO.",
    icon: "🌍",
  },
];

export default function UploadVisibilityStep({
  value,
  onChange,
  rightsConfirmed = false,
  onRightsConfirmedChange,
}: UploadVisibilityStepProps) {
  return (
    <div className="space-y-7">
      {/* Heading */}
      <div>
        <h2 className="text-xl font-semibold text-white">
          Visibility settings
        </h2>

        <p className="mt-2 text-sm text-veyro-muted">
          Choose who can watch your video.
        </p>
      </div>

      {/* Visibility options */}
      <div className="space-y-4">
        {VISIBILITY_OPTIONS.map((option) => {
          const selected = value === option.value;

          return (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-4 rounded-xl border p-5 transition-all ${
                selected
                  ? "border-veyro-coral bg-veyro-coral/5"
                  : "border-white/10 bg-veyro-bg hover:border-white/30"
              }`}
            >
              {/* Radio */}
              <input
                type="radio"
                name="video-visibility"
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="mt-1 h-4 w-4 accent-veyro-coral"
              />

              {/* Icon */}
              <span className="text-2xl">{option.icon}</span>

              {/* Text */}
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-white">
                    {option.title}
                  </span>

                  {selected && (
                    <span className="rounded-pill bg-veyro-coral/10 px-2 py-1 text-[10px] font-medium text-veyro-coral">
                      Selected
                    </span>
                  )}
                </span>

                <span className="mt-2 block text-xs leading-5 text-veyro-muted">
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {/* Selected visibility information */}
      <div className="rounded-xl border border-white/10 bg-veyro-studio p-4">
        <h3 className="text-sm font-semibold text-white">
          Your video will be {value}
        </h3>

        <p className="mt-2 text-xs leading-5 text-veyro-muted">
          {value === "private" &&
            "Your video is private. Other VEYRO users cannot watch it."}

          {value === "unlisted" &&
            "Your video can be watched by people who have its direct link."}

          {value === "public" &&
            "Your video is intended for public viewing and discovery on VEYRO."}
        </p>
      </div>

      {/* Required copyright / ownership confirmation */}
      {onRightsConfirmedChange && (
        <div
          className={`rounded-xl border p-4 transition ${
            rightsConfirmed
              ? "border-emerald-500/40 bg-emerald-500/5"
              : "border-veyro-gold/40 bg-veyro-gold/5"
          }`}
        >
          <label className="flex cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              name="rights-confirmed"
              checked={rightsConfirmed}
              onChange={(event) =>
                onRightsConfirmedChange(event.target.checked)
              }
              required
              className="mt-1 h-4 w-4 shrink-0 rounded accent-veyro-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            />
            <span className="text-xs leading-5 text-veyro-secondary">
              <span className="block font-semibold text-white">
                I own this content or have permission to upload it
              </span>
              <span className="mt-1 block text-veyro-muted">
                By uploading, you confirm you hold all rights and licenses
                needed to share this video and agree to our{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  className="font-medium text-veyro-coral underline-offset-4 hover:underline"
                >
                  Terms
                </Link>
                ,{" "}
                <Link
                  href="/copyright"
                  target="_blank"
                  className="font-medium text-veyro-coral underline-offset-4 hover:underline"
                >
                  Copyright Policy
                </Link>
                , and{" "}
                <Link
                  href="/community-guidelines"
                  target="_blank"
                  className="font-medium text-veyro-coral underline-offset-4 hover:underline"
                >
                  Community Guidelines
                </Link>
                .
              </span>
            </span>
          </label>
        </div>
      )}

      {/* Publishing notice */}
      <p className="text-xs text-veyro-muted">
        You can change video visibility later through VEYRO Creator Studio.
      </p>
    </div>
  );
}
