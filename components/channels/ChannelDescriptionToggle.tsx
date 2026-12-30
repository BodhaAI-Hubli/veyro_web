"use client";

import { useState } from "react";

export default function ChannelDescriptionToggle({
  description,
}: {
  description: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const trimmed = description.trim();
  if (!trimmed) return null;

  const isLong = trimmed.length > 140 || trimmed.includes("\n");

  return (
    <div className="mt-2.5 max-w-2xl">
      <p
        className={`whitespace-pre-line text-sm leading-6 text-veyro-secondary ${
          expanded ? "" : "line-clamp-2"
        }`}
      >
        {trimmed}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="mt-1 inline-flex min-h-8 items-center text-xs font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          {expanded ? "Show less" : "...more"}
        </button>
      )}
    </div>
  );
}
