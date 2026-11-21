interface Props {
  value: string;
  onChange: (value: string) => void;
}

const LANGUAGES = [
  "Kannada",
  "English",
  "Hindi",
  "Tamil",
  "Telugu",
  "Malayalam",
  "Marathi",
];

export default function VideoLanguageSelect({ value, onChange }: Props) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium">Video language</label>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-white/10 bg-[#0B0F19] px-4 py-3 text-sm outline-none"
      >
        {LANGUAGES.map((language) => (
          <option key={language} value={language}>
            {language}
          </option>
        ))}
      </select>
    </div>
  );
}
