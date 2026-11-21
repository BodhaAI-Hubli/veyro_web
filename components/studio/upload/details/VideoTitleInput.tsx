interface Props {
  value: string;
  onChange: (value: string) => void;
}

export default function VideoTitleInput({ value, onChange }: Props) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">
        Video title <span className="text-[#FF4757]">*</span>
      </label>

      <input
        value={value}
        maxLength={100}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Add a title for your video"
        className="w-full rounded-xl border border-white/10 bg-[#0B0F19] px-4 py-3 text-sm outline-none focus:border-[#FF4757]"
      />

      <p className="mt-1 text-right text-xs text-gray-500">
        {value.length}/100
      </p>
    </div>
  );
}
