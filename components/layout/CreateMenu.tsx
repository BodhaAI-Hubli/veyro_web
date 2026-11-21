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
        className="flex items-center gap-2 rounded-full border border-slate-700 bg-[#1E293B] px-4 py-2 text-sm font-semibold text-white hover:border-[#FF4757]"
      >
        <Plus size={18} className="text-[#FFA502]" />
        Create
        <ChevronDown size={15} />
      </button>

      {open && (
        <>
          <button
            aria-label="Close create menu"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-12 z-50 w-52 rounded-xl border border-slate-700 bg-[#1E293B] p-2 shadow-2xl">
            <Link
              href="/studio/upload"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-white hover:bg-slate-700"
            >
              <Upload size={18} className="text-[#FFA502]" />
              Upload video
            </Link>
            <Link
              href="/studio/shorts/create"
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-lg px-3 py-3 text-sm text-white hover:bg-slate-700"
            >
              <Clapperboard size={18} className="text-[#FF4757]" />
              Create Short
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
