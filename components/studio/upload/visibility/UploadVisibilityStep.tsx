"use client";

import type { VideoVisibility } from "../types";

interface UploadVisibilityStepProps {
  value: VideoVisibility;
  onChange: (value: VideoVisibility) => void;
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
}: UploadVisibilityStepProps) {
  return (
    <div className="space-y-7">
      {/* Heading */}
      <div>
        <h2 className="text-xl font-semibold text-white">
          Visibility settings
        </h2>

        <p className="mt-2 text-sm text-gray-400">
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
                  ? "border-[#FF4757] bg-[#FF4757]/5"
                  : "border-white/10 bg-[#0B0F19] hover:border-white/30"
              }`}
            >
              {/* Radio */}
              <input
                type="radio"
                name="video-visibility"
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="mt-1 h-4 w-4 accent-[#FF4757]"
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
                    <span className="rounded-full bg-[#FF4757]/10 px-2 py-1 text-[10px] font-medium text-[#FF4757]">
                      Selected
                    </span>
                  )}
                </span>

                <span className="mt-2 block text-xs leading-5 text-gray-400">
                  {option.description}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {/* Selected visibility information */}
      <div className="rounded-xl border border-white/10 bg-[#101521] p-4">
        <h3 className="text-sm font-semibold text-white">
          Your video will be {value}
        </h3>

        <p className="mt-2 text-xs leading-5 text-gray-400">
          {value === "private" &&
            "Your video is private. Other VEYRO users cannot watch it."}

          {value === "unlisted" &&
            "Your video can be watched by people who have its direct link."}

          {value === "public" &&
            "Your video is intended for public viewing and discovery on VEYRO."}
        </p>
      </div>

      {/* Publishing notice */}
      <p className="text-xs text-gray-500">
        You can change video visibility later through VEYRO Creator Studio.
      </p>
    </div>
  );
}
