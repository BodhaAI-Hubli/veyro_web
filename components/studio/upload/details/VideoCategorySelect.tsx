interface Props {
  value: string;
  onChange: (value: string) => void;
}

const CATEGORIES = [
  "Other",
  "Education",
  "Entertainment",
  "Gaming",
  "Music",
  "Technology",
  "News",
  "Sports",
  "Travel",
  "Comedy",
];

export default function VideoCategorySelect({ value, onChange }: Props) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">Category</label>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-white/10 bg-[#0B0F19] px-4 py-3 text-sm outline-none"
      >
        {CATEGORIES.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>
    </div>
  );
}
