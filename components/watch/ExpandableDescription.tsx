"use client";

import { useState } from "react";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { TimeAgo } from "@/components/ui";
import { LAUNCH_CITY, getLocalAreaBySlug } from "@/config/hubli-dharwad";
import { getRegionBySlug } from "@/config/regions";
import { formatFixedUtcDate, formatViews } from "@/features/videos";

interface ExpandableDescriptionProps {
  title?: string;
  visibility?: string | null;
  channelHandle?: string | null;
  channelHref?: string | null;
  description: string | null;
  likeCount?: number | null;
  viewCount?: number | null;
  uploadDate: string;
  createdAt: string | null | undefined;
  category: string | null;
  language: string | null;
  region?: string | null;
  area?: string | null;
  tags: string[] | null;
}

export default function ExpandableDescription({
  title,
  visibility,
  description,
  viewCount,
  uploadDate,
  createdAt,
  category,
  language,
  region,
  area,
  tags,
}: ExpandableDescriptionProps) {
  const [expanded, setExpanded] = useState(false);

  const trimmed = description?.trim() ?? "";
  const visibleTags = (tags ?? []).filter(Boolean);
  const hasRelativeDate = Boolean(formatFixedUtcDate(createdAt));
  const district = LAUNCH_CITY.multiDistrictEnabled
    ? getRegionBySlug(region)
    : null;
  const localArea = getLocalAreaBySlug(area);
  const locationLabel = localArea
    ? localArea.nameEn
    : district
      ? `${district.nameEn}, Karnataka`
      : null;
  const hasExpandableDetails = Boolean(
    trimmed ||
      category ||
      language ||
      locationLabel ||
      visibleTags.length > 0 ||
      uploadDate,
  );

  return (
    <section
      aria-label="Video description and details"
      className="mt-4 rounded-card border border-white/[0.07] bg-veyro-surface px-3.5 py-3 transition sm:px-4 sm:py-3.5"
    >
      {title && (
        <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-base font-bold leading-snug text-white">
            {title}
          </h2>
          {visibility && visibility !== "public" && (
            <span className="rounded-pill border border-white/10 bg-veyro-bg/60 px-3 py-1 text-xs font-medium capitalize text-veyro-secondary">
              {visibility}
            </span>
          )}
        </div>
      )}

      {/* Single summary line: "{views} views · {time ago} · {region}, Karnataka · {language}" */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-white">
        <span>{formatViews(viewCount)}</span>

        {(hasRelativeDate || uploadDate) && (
          <>
            <span className="text-veyro-muted" aria-hidden="true">
              ·
            </span>
            <span>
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

        {locationLabel && (
          <>
            <span className="text-veyro-muted" aria-hidden="true">
              ·
            </span>
            <span className="text-veyro-gold">{locationLabel}</span>
          </>
        )}

        {language && (
          <>
            <span className="text-veyro-muted" aria-hidden="true">
              ·
            </span>
            <span className="text-veyro-secondary">{language}</span>
          </>
        )}
      </div>

      {/* Collapsed 2-line preview with in-place show more */}
      {!expanded && (
        <div className="mt-2">
          {trimmed ? (
            <p className="line-clamp-2 whitespace-pre-line text-sm leading-6 text-veyro-secondary">
              {trimmed}
            </p>
          ) : (
            <p className="text-sm text-veyro-muted">No description provided.</p>
          )}

          {hasExpandableDetails && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-expanded={false}
              className="mt-1 inline-flex min-h-10 items-center rounded-pill px-1 text-xs font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              show more
            </button>
          )}
        </div>
      )}

      {expanded && (
        <div className="mt-3 border-t border-white/[0.06] pt-3">
          {trimmed ? (
            <p className="whitespace-pre-line text-sm leading-6 text-veyro-secondary">
              {trimmed}
            </p>
          ) : (
            <p className="text-sm text-veyro-muted">No description provided.</p>
          )}

          {(category || language || locationLabel) && (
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
              {localArea ? (
                <span className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-veyro-gold/35 bg-veyro-gold/10 px-3 py-1 text-[11px] font-medium text-veyro-gold">
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  <span>{localArea.nameEn}</span>
                </span>
              ) : (
                district && (
                  <Link
                    href={`/local?region=${encodeURIComponent(district.slug)}`}
                    className="inline-flex min-h-10 items-center gap-1 rounded-pill border border-veyro-coral/35 bg-veyro-coral/10 px-3 py-1 text-[11px] font-medium text-veyro-coral transition hover:bg-veyro-coral/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                  >
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    <span>{district.nameEn}</span>
                  </Link>
                )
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
            className="mt-2 inline-flex min-h-10 items-center rounded-pill px-1 text-xs font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            Show less
          </button>
        </div>
      )}
    </section>
  );
}
