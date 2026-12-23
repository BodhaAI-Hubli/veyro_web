"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { TimeAgo } from "@/components/ui";
import { getRegionBySlug } from "@/config/regions";
import {
  formatFixedUtcDate,
  formatLikes,
  formatViews,
} from "@/features/videos";

interface ExpandableDescriptionProps {
  title: string;
  visibility?: string | null;
  channelHandle: string | null;
  channelHref: string | null;
  description: string | null;
  likeCount?: number | null;
  viewCount?: number | null;
  uploadDate: string;
  createdAt: string | null | undefined;
  category: string | null;
  language: string | null;
  region?: string | null;
  tags: string[] | null;
}

export default function ExpandableDescription({
  title,
  visibility,
  channelHandle,
  channelHref,
  description,
  likeCount,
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
  const visibleTags = (tags ?? []).filter(Boolean);
  const hasRelativeDate = Boolean(formatFixedUtcDate(createdAt));
  const district = getRegionBySlug(region);
  const hasExpandableDetails = Boolean(
    trimmed || category || language || district || visibleTags.length > 0 || uploadDate,
  );

  return (
    <section
      aria-label="Video title and description"
      className="mt-3 rounded-card border border-white/[0.07] bg-veyro-surface px-3.5 py-2.5 transition sm:px-4 sm:py-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h1 className="text-lg font-bold leading-snug text-white sm:text-xl md:text-2xl">
          {title}
        </h1>

        {visibility && visibility !== "public" && (
          <span className="rounded-pill border border-white/10 bg-veyro-bg/60 px-3 py-1 text-xs font-medium capitalize text-veyro-secondary">
            {visibility}
          </span>
        )}
      </div>

      {/* Single summary line: channel handle, like count, view count, time ago, and ...more */}
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-veyro-secondary">
        {channelHandle && (
          <>
            {channelHref ? (
              <Link
                href={channelHref}
                className="font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                @{channelHandle}
              </Link>
            ) : (
              <span className="font-semibold text-white">@{channelHandle}</span>
            )}
            <span className="text-veyro-muted" aria-hidden="true">
              ·
            </span>
          </>
        )}

        <span className="font-medium text-white">{formatLikes(likeCount)}</span>

        <span className="text-veyro-muted" aria-hidden="true">
          ·
        </span>

        <span className="font-medium text-white">{formatViews(viewCount)}</span>

        {(hasRelativeDate || uploadDate) && (
          <>
            <span className="text-veyro-muted" aria-hidden="true">
              ·
            </span>
            <span className="text-veyro-muted">
              {hasRelativeDate ? (
                expanded && uploadDate ? (
                  <>
                    {uploadDate} (<TimeAgo dateTime={createdAt} />)
                  </>
                ) : (
                  <TimeAgo dateTime={createdAt} />
                )
              ) : (
                uploadDate
              )}
            </span>
          </>
        )}

        {hasExpandableDetails && !expanded && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-expanded={false}
            className="inline-flex min-h-10 items-center rounded-pill px-1.5 text-xs font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            ...more
          </button>
        )}
      </div>

      {expanded && (
        <div className="mt-3 border-t border-white/[0.06] pt-3">
          {trimmed ? (
            <p className="whitespace-pre-line text-sm leading-6 text-veyro-secondary">
              {trimmed}
            </p>
          ) : (
            <p className="text-sm text-veyro-muted">No description provided.</p>
          )}

          {(category || language || district) && (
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
                  className="inline-flex items-center gap-1 rounded-pill border border-veyro-coral/35 bg-veyro-coral/10 px-2.5 py-0.5 text-[11px] font-medium text-veyro-coral transition hover:bg-veyro-coral/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  <span>{district.nameEn}</span>
                </Link>
              )}
            </div>
          )}

          {visibleTags.length > 0 && (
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

          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-expanded={true}
            className="mt-3 inline-flex min-h-10 items-center rounded-pill px-1.5 text-xs font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            Show less
          </button>
        </div>
      )}
    </section>
  );
}
