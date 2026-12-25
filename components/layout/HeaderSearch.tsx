"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import VoiceSearchButton from "./VoiceSearchButton";

export default function HeaderSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = query.trim();
    if (!value) return;

    const params = new URLSearchParams();
    params.set("search", value);

    router.push(`/?${params.toString()}`);
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl items-center justify-center gap-2">
      <form
        onSubmit={submitSearch}
        role="search"
        className="flex min-h-10 min-w-0 flex-1 overflow-hidden rounded-pill border border-white/10 bg-veyro-surface/75 transition focus-within:border-veyro-coral"
      >
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search videos, creators..."
          aria-label="Search VEYRO"
          className="min-h-10 min-w-0 flex-1 bg-transparent px-5 py-2 text-sm text-white outline-none placeholder:text-veyro-muted"
        />

        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQuery("")}
            className="min-h-10 px-2.5 text-veyro-muted hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <X size={17} />
          </button>
        )}

        <button
          type="submit"
          aria-label="Search"
          className="flex min-h-10 w-14 shrink-0 items-center justify-center border-l border-white/10 bg-veyro-surface text-veyro-secondary transition hover:bg-veyro-surface/90 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <Search size={19} />
        </button>
      </form>

      <VoiceSearchButton onResult={setQuery} />
    </div>
  );
}
