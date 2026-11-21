interface Props {
  value: string[];
  onChange: (value: string[]) => void;
}

export default function VideoTagsInput({ value, onChange }: Props) {
  function addTag(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" && event.key !== ",") return;

    event.preventDefault();

    const input = event.currentTarget;
    const tag = input.value.trim().replace(/,$/, "");

    if (!tag || value.length >= 20) return;

    if (value.some((item) => item.toLowerCase() === tag.toLowerCase())) {
      input.value = "";
      return;
    }

    onChange([...value, tag]);
    input.value = "";
  }

  function removeTag(tag: string) {
    onChange(value.filter((item) => item !== tag));
  }

  return (
    <div>
      <label className="mb-2 block text-sm font-medium">Video tags</label>

      <input
        type="text"
        onKeyDown={addTag}
        placeholder="Type a tag and press Enter"
        className="w-full rounded-xl border border-white/10 bg-[#0B0F19] px-4 py-3 text-sm outline-none focus:border-[#FF4757]"
      />

      <p className="mt-2 text-xs text-gray-500">
        Add up to 20 tags. Press Enter or comma after each tag.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {value.map((tag) => (
          <span
            key={tag}
            className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs"
          >
            {tag}

            <button
              type="button"
              onClick={() => removeTag(tag)}
              aria-label={`Remove ${tag}`}
              className="text-gray-400 hover:text-red-400"
            >
              ×
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}
