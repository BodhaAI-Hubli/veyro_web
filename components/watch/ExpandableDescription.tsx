"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { TimeAgo } from "@/components/ui";
import { getRegionBySlug } from "@/config/regions";
import { formatFixedUtcDate, formatViews } from "@/features/videos";

interface ExpandableDescriptionProps {
  description: string | null;
  viewCount?: number | null;
  uploadDate: string;
  createdAt: string | null | undefined;
  category: string | null;
  language: string | null;
  region?: string | null;
  tags: string[] | null;
}

const PREVIEW_CHAR_LIMIT = 140;

export default function ExpandableDescription({
  description,
  viewCount,
  uploadDate,
  createdAt,
  category,
  language,
  region,
  tags,
}: ExpandableDescriptionProps) {
  const [expanded, setExpanded] = useState(false);

  const trimmed = description?.trim() ?? "";
  const isLong =
    trimmed.length > PREVIEW_CHAR_LIMIT || trimmed.split("\n").length > 2;
  const visibleTags = (tags ?? []).filter(Boolean);
  const previewTags = visibleTags.slice(0, 3);
  const hasRelativeDate = Boolean(formatFixedUtcDate(createdAt));
  const district = getRegionBySlug(region);
  const hasExtraDetails =
    isLong ||
    visibleTags.length > previewTags.length ||
    Boolean(category || language || district);

  return (
    <section
      aria-label="Video details"
      className={`mt-4 rounded-card border border-white/[0.07] bg-veyro-surface p-3.5 transition sm:p-4 ${
        !expanded && hasExtraDetails ? "hover:bg-veyro-surface/85" : ""
      }`}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-white">
        <span>{formatViews(viewCount)}</span>
        {hasRelativeDate ? (
          <>
            <span className="text-veyro-muted" aria-hidden="true">
              ·
            </span>
            <span>
              {expanded && uploadDate ? (
                <>
                  {uploadDate} (<TimeAgo dateTime={createdAt} />)
                </>
              ) : (
                <TimeAgo dateTime={createdAt} />
              )}
            </span>
          </>
        ) : uploadDate ? (
          <>
            <span className="text-veyro-muted" aria-hidden="true">
              ·
            </span>
            <span>{uploadDate}</span>
          </>
        ) : null}

        {!expanded &&
          previewTags.map((tag) => (
            <span key={tag} className="font-medium text-veyro-gold">
              #{tag}
            </span>
          ))}
      </div>

      {trimmed ? (
        <div className="mt-2">
          <p
            className={`whitespace-pre-line text-sm leading-6 text-slate-200 ${
              !expanded && isLong ? "line-clamp-2" : ""
            }`}
          >
            {trimmed}
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-veyro-muted">
          No description provided.
        </p>
      )}

      {expanded && (category || language || district) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {category && (
            <span className="rounded-pill border border-white/10 bg-veyro-bg/60 px-2.5 py-0.5 text-[11px] font-medium text-white">
              {category}
            </span>
          )}
          {language && (
            <span className="rounded-pill border border-veyro-gold/30 bg-veyro-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-veyro-gold">
              {language}
            </span>
          )}
          {district && (
            <Link
              href={`/local?region=${encodeURIComponent(district.slug)}`}
              className="inline-flex items-center gap-1 rounded-pill border border-veyro-coral/35 bg-veyro-coral/10 px-2.5 py-0.5 text-[11px] font-medium text-veyro-coral transition hover:bg-veyro-coral/20"
            >
              <MapPin className="h-3 w-3" aria-hidden="true" />
              <span>{district.nameEn}</span>
            </Link>
          )}
        </div>
      )}

      {expanded && visibleTags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.06] pt-3">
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

      {hasExtraDetails && (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          aria-expanded={expanded}
          className="mt-2 rounded-sm text-xs font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          {expanded ? "Show less" : "...more"}
        </button>
      )}
    </section>
  );
}
