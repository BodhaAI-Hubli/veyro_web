"use client";

import type { EarningsPreference } from "../types";

interface Props {
  value: EarningsPreference;
  onChange: (value: EarningsPreference) => void;
}

export default function EarningsStep({ value, onChange }: Props) {
  return (
    <div>
      <h2 className="text-xl font-semibold">Earnings preferences</h2>

      <p className="mt-2 text-sm text-gray-400">
        Choose whether you would like to enable monetization for this video.
      </p>

      <div className="mt-7 space-y-3">
        <label
          className={`flex cursor-pointer gap-4 rounded-xl border p-4 transition ${
            value === "enabled"
              ? "border-[#FF4757] bg-[#FF4757]/5"
              : "border-white/10 hover:border-white/30"
          }`}
        >
          <input
            type="radio"
            name="earnings"
            value="enabled"
            checked={value === "enabled"}
            onChange={() => onChange("enabled")}
            className="mt-1 accent-[#FF4757]"
          />

          <span>
            <span className="block text-sm font-semibold text-white">
              Enable earnings preference
            </span>
            <span className="mt-1 block text-xs leading-5 text-gray-400">
              Indicate that you want this video to be considered for future
              monetization features.
            </span>
          </span>
        </label>

        <label
          className={`flex cursor-pointer gap-4 rounded-xl border p-4 transition ${
            value === "disabled"
              ? "border-[#FF4757] bg-[#FF4757]/5"
              : "border-white/10 hover:border-white/30"
          }`}
        >
          <input
            type="radio"
            name="earnings"
            value="disabled"
            checked={value === "disabled"}
            onChange={() => onChange("disabled")}
            className="mt-1 accent-[#FF4757]"
          />

          <span>
            <span className="block text-sm font-semibold text-white">
              Keep earnings disabled
            </span>
            <span className="mt-1 block text-xs leading-5 text-gray-400">
              Do not enable the monetization preference for this video.
            </span>
          </span>
        </label>
      </div>

      <div className="mt-6 rounded-xl border border-[#FFA502]/20 bg-[#FFA502]/5 p-4">
        <p className="text-sm font-medium text-[#FFA502]">
          Monetization integration pending
        </p>

        <p className="mt-2 text-xs leading-5 text-gray-400">
          This is a saved UI preference only. It does not activate monetization,
          confirm eligibility, or generate earnings. Actual creator monetization
          will require a separate backend implementation.
        </p>
      </div>
    </div>
  );
}
