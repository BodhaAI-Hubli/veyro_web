"use client";

import { useState } from "react";
import { TimeAgo } from "@/components/ui";
import { formatFixedUtcDate, formatViews } from "@/features/videos";

interface ExpandableDescriptionProps {
  description: string | null;
  viewCount?: number | null;
  uploadDate: string;
  createdAt: string | null | undefined;
  category: string | null;
  language: string | null;
  tags: string[] | null;
}

const PREVIEW_CHAR_LIMIT = 180;

export default function ExpandableDescription({
  description,
  viewCount,
  uploadDate,
  createdAt,
  category,
  language,
  tags,
}: ExpandableDescriptionProps) {
  const [expanded, setExpanded] = useState(false);

  const trimmed = description?.trim() ?? "";
  const isLong =
    trimmed.length > PREVIEW_CHAR_LIMIT || trimmed.split("\n").length > 3;
  const visibleTags = (tags ?? []).filter(Boolean);
  const hasRelativeDate = Boolean(formatFixedUtcDate(createdAt));

  return (
    <section
      aria-label="Video details"
      className="mt-4 rounded-card border border-white/[0.07] bg-veyro-surface p-4"
    >
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-veyro-secondary">
        <span className="font-semibold text-white">
          {formatViews(viewCount)}
        </span>
        {uploadDate && (
          <>
            <span className="text-veyro-muted">·</span>
            <span>Uploaded {uploadDate}</span>
          </>
        )}
        {hasRelativeDate && (
          <span className="text-veyro-muted">
            (<TimeAgo dateTime={createdAt} />)
          </span>
        )}
        {category && (
          <span className="rounded-pill border border-white/10 bg-veyro-bg/60 px-2.5 py-0.5 text-[11px] text-white">
            {category}
          </span>
        )}
        {language && (
          <span className="rounded-pill border border-veyro-gold/30 bg-veyro-gold/10 px-2.5 py-0.5 text-[11px] text-veyro-gold">
            {language}
          </span>
        )}
      </div>

      {trimmed ? (
        <div className="mt-3">
          <p
            className={`whitespace-pre-line text-sm leading-6 text-slate-200 ${
              !expanded && isLong ? "line-clamp-3" : ""
            }`}
          >
            {trimmed}
          </p>

          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              className="mt-2 text-xs font-semibold text-veyro-gold transition hover:text-veyro-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {expanded ? "Show less" : "Show more"}
            </button>
          )}
        </div>
      ) : (
        <p className="mt-3 text-sm text-veyro-muted">
          No description provided.
        </p>
      )}

      {visibleTags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3">
          {visibleTags.map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-white/10 bg-veyro-bg/50 px-2 py-1 text-[11px] text-veyro-muted"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
