interface Props {
  value: string;
  onChange: (value: string) => void;
}

export default function VideoDescriptionInput({ value, onChange }: Props) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">Description</label>

      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={6}
        maxLength={5000}
        placeholder="Tell viewers what your video is about..."
        className="w-full resize-y rounded-xl border border-white/10 bg-[#0B0F19] px-4 py-3 text-sm outline-none focus:border-[#FF4757]"
      />

      <p className="mt-1 text-right text-xs text-gray-500">
        {value.length}/5000
      </p>
    </div>
  );
}
