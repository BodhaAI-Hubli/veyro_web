"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";

type Props = {
  onClose: () => void;
};

export default function MobileSearchBar({ onClose }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();

    if (!value) return;

    router.push(`/?search=${encodeURIComponent(value)}`);
    onClose();
  }

  return (
    <form
      onSubmit={handleSearch}
      role="search"
      aria-label="Search VEYRO"
      className="flex items-center gap-2"
    >
      <div className="flex min-w-0 flex-1 items-center rounded-pill border border-white/15 bg-veyro-surface px-3.5 focus-within:border-veyro-coral">
        <Search size={18} className="shrink-0 text-veyro-muted" aria-hidden="true" />

        <input
          autoFocus
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search VEYRO..."
          aria-label="Search VEYRO"
          className="h-11 min-w-0 flex-1 bg-transparent px-2.5 text-sm text-white outline-none placeholder:text-veyro-muted"
        />
      </div>

      <button
        type="submit"
        aria-label="Submit search"
        className="inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-pill bg-veyro-coral text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Search size={18} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onClose}
        aria-label="Close search"
        className="inline-flex h-11 w-11 min-h-11 min-w-11 shrink-0 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-veyro-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
      >
        <X size={20} aria-hidden="true" />
      </button>
    </form>
  );
}
