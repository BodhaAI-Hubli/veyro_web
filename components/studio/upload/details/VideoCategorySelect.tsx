import { CREATOR_CATEGORIES } from "@/config/hubli-dharwad";

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export default function VideoCategorySelect({ value, onChange }: Props) {
  const labels = CREATOR_CATEGORIES.map((item) => item.label);
  const options =
    value && !labels.includes(value) ? [...labels, value] : labels;

  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-white">
        Category
      </label>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-control border border-white/10 bg-veyro-bg px-4 py-3 text-sm text-white outline-none transition focus:border-veyro-coral"
      >
        {options.map((category) => (
          <option key={category} value={category} className="bg-veyro-surface">
            {category}
          </option>
        ))}
      </select>
    </div>
  );
}
