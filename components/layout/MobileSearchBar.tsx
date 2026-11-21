"use client";

import { useState, type FormEvent } from "react";
import { Search, X } from "lucide-react";

type Props = {
  onClose: () => void;
};

export default function MobileSearchBar({ onClose }: Props) {
  const [query, setQuery] = useState("");

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();

    if (!value) return;

    window.location.href = `/?search=${encodeURIComponent(value)}`;
  }

  return (
    <form
      onSubmit={handleSearch}
      className="flex items-center gap-2 border-t border-slate-800 px-3 py-3 md:hidden"
    >
      <div className="flex min-w-0 flex-1 items-center rounded-full border border-slate-700 bg-[#1E293B] px-4 focus-within:border-[#FF4757]">
        <Search size={18} className="shrink-0 text-slate-400" />

        <input
          autoFocus
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search VEYRO..."
          aria-label="Search VEYRO"
          className="min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-white outline-none placeholder:text-slate-400"
        />
      </div>

      <button
        type="submit"
        aria-label="Submit search"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FF4757] text-white hover:bg-[#e63d4c]"
      >
        <Search size={18} />
      </button>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close search"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-300 hover:bg-slate-800"
      >
        <X size={20} />
      </button>
    </form>
  );
}
