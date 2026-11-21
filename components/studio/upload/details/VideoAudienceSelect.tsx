import type { VideoAudience } from "../types";

interface Props {
  value: VideoAudience | "";
  onChange: (value: VideoAudience) => void;
}

export default function VideoAudienceSelect({ value, onChange }: Props) {
  return (
    <div>
      <label className="mb-3 block text-sm font-medium">Audience</label>

      <div className="space-y-3">
        <label className="flex cursor-pointer gap-3 rounded-xl border border-white/10 p-4">
          <input
            type="radio"
            name="audience"
            checked={value === "not_made_for_kids"}
            onChange={() => onChange("not_made_for_kids")}
          />

          <span>
            <span className="block text-sm font-medium">
              No, it&apos;s not made for kids
            </span>
            <span className="mt-1 block text-xs text-gray-500">
              General audience content.
            </span>
          </span>
        </label>

        <label className="flex cursor-pointer gap-3 rounded-xl border border-white/10 p-4">
          <input
            type="radio"
            name="audience"
            checked={value === "made_for_kids"}
            onChange={() => onChange("made_for_kids")}
          />

          <span>
            <span className="block text-sm font-medium">
              Yes, it&apos;s made for kids
            </span>
            <span className="mt-1 block text-xs text-gray-500">
              Content specifically directed at children.
            </span>
          </span>
        </label>
      </div>
    </div>
  );
}
