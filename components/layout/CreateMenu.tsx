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
        className="flex items-center gap-2 rounded-pill border border-slate-700 bg-veyro-surface px-4 py-2 text-sm font-semibold text-white transition hover:border-veyro-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
      >
        <Plus size={18} className="text-veyro-gold" />
        Create
        <ChevronDown size={15} />
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close create menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-12 z-50 w-56 rounded-control border border-slate-700 bg-veyro-surface p-2 shadow-2xl">
            <Link
              href="/studio/upload"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Upload size={18} className="text-veyro-gold" />
              Upload video
            </Link>
            <div
              aria-disabled="true"
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-slate-500"
            >
              <Clapperboard size={18} />
              <span className="flex-1">Create Short</span>
              <span className="rounded-pill border border-white/10 px-2 py-0.5 text-[10px] text-veyro-muted">
                Soon
              </span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
