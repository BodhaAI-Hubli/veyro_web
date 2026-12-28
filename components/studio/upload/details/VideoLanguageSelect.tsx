import { SUPPORTED_LANGUAGES } from "@/components/layout/language";

interface Props {
  value: string;
  onChange: (value: string) => void;
}

export default function VideoLanguageSelect({ value, onChange }: Props) {
  const toggleLabels = SUPPORTED_LANGUAGES.map((item) => item.label);
  const options =
    value && !toggleLabels.includes(value)
      ? [...toggleLabels, value]
      : toggleLabels;

  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-white">
        Video language
      </label>

      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-control border border-white/10 bg-veyro-bg px-4 py-3 text-sm text-white outline-none transition focus:border-veyro-coral"
      >
        {options.map((language) => (
          <option key={language} value={language} className="bg-veyro-surface">
            {language}
          </option>
        ))}
      </select>
    </div>
  );
}
