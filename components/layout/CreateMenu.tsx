"use client";

import { useState } from "react";
import { ChevronDown, Clapperboard, Plus, Upload } from "lucide-react";
import Link from "next/link";

export default function CreateMenu() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-pill bg-veyro-coral px-4 text-sm font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <Plus size={18} className="text-white" aria-hidden="true" />
        <span>Create</span>
        <ChevronDown size={15} className="text-white/90" aria-hidden="true" />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close create menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-12 z-50 w-56 rounded-control border border-white/10 bg-veyro-surface p-2 shadow-2xl">
            <Link
              href="/studio/upload"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Upload size={18} className="text-veyro-gold" />
              Upload video
            </Link>
            <Link
              href="/studio/upload?mode=short"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Clapperboard size={18} className="text-veyro-coral" />
              Create Short
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
