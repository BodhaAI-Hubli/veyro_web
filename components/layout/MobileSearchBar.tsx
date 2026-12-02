"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { IconButton } from "@/components/ui";

type Props = {
  onClose: () => void;
};

export default function MobileSearchBar({ onClose }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();

    if (!value) return;

    router.push(`/?search=${encodeURIComponent(value)}`);
  }

  return (
    <form
      onSubmit={handleSearch}
      role="search"
      className="flex items-center gap-2 border-t border-slate-800 px-3 py-3 md:hidden"
    >
      <div className="flex min-w-0 flex-1 items-center rounded-pill border border-slate-700 bg-veyro-surface px-4 focus-within:border-veyro-coral">
        <Search size={18} className="shrink-0 text-slate-400" aria-hidden="true" />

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

      <IconButton
        type="submit"
        aria-label="Submit search"
        variant="accent"
      >
        <Search size={18} />
      </IconButton>

      <IconButton
        onClick={onClose}
        aria-label="Close search"
        variant="ghost"
      >
        <X size={20} />
      </IconButton>
    </form>
  );
}
