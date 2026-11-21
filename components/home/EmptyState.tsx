import { Compass, Search } from "lucide-react";

type Props = {
  title?: string;
  message?: string;
  onReset?: () => void;
};

export default function EmptyState({
  title = "No videos found",
  message = "Try another category or search for a different creator.",
  onReset,
}: Props) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-[#111827] px-5 py-14 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#1E293B]">
        {title.toLowerCase().includes("load") ? (
          <Compass size={24} className="text-[#94A3B8]" />
        ) : (
          <Search size={24} className="text-[#94A3B8]" />
        )}
      </div>

      <h3 className="mt-4 font-semibold text-white">{title}</h3>

      <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-[#94A3B8]">
        {message}
      </p>

      {onReset && (
        <button
          type="button"
          onClick={onReset}
          className="mt-5 rounded-lg bg-[#1E293B] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#334155]"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}
