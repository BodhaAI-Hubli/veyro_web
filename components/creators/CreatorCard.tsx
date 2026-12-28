import Link from "next/link";
import { BadgeCheck, Film, MapPin, Star, Users } from "lucide-react";
import { Avatar } from "@/components/ui";
import {
  getCreatorCategoryBySlug,
  getLocalAreaBySlug,
} from "@/config/hubli-dharwad";
import type { CreatorDirectoryItem } from "@/features/channels/types";
import { formatCompactCount } from "@/features/videos/utils";

export interface CreatorCardProps {
  creator: CreatorDirectoryItem;
  featured?: boolean;
}

/**
 * Public card for a channel in `/creators`.
 * Only renders the `Local creator` badge when `is_verified_local === true`
 * and `featured_note` when `is_featured === true`.
 */
export default function CreatorCard({
  creator,
  featured = false,
}: CreatorCardProps) {
  const area = getLocalAreaBySlug(creator.area);
  const category = getCreatorCategoryBySlug(creator.primary_category);
  const subscriberLabel =
    creator.subscriber_count === 1 ? "subscriber" : "subscribers";
  const videoLabel = creator.readyVideoCount === 1 ? "video" : "videos";
  const showFeaturedNote =
    featured && creator.is_featured && Boolean(creator.featured_note?.trim());

  return (
    <Link
      href={`/channel/${encodeURIComponent(creator.handle)}`}
      className={`group flex h-full flex-col rounded-card border p-4 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
        featured
          ? "border-veyro-gold/35 bg-veyro-surface hover:border-veyro-gold/60"
          : "border-white/10 bg-veyro-surface hover:border-white/25"
      }`}
    >
      <div className="flex items-start gap-3.5">
        <Avatar
          src={creator.avatar_url}
          alt={creator.channel_name}
          name={creator.channel_name}
          size="lg"
          ring={featured}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate text-base font-semibold text-white group-hover:text-veyro-coral">
              {creator.channel_name}
            </h3>

            {creator.is_verified_local && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-veyro-gold/40 bg-veyro-gold/15 px-2 py-0.5 text-[11px] font-semibold text-veyro-gold">
                <BadgeCheck className="h-3 w-3" aria-hidden="true" />
                <span>Local creator</span>
              </span>
            )}
          </div>

          <p className="mt-0.5 truncate text-xs text-veyro-muted">
            @{creator.handle}
          </p>

          {(area || category) && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-veyro-secondary">
              {area && (
                <span className="inline-flex items-center gap-1 rounded-pill bg-veyro-surface-alt px-2 py-0.5">
                  <MapPin
                    className="h-3 w-3 shrink-0 text-veyro-gold"
                    aria-hidden="true"
                  />
                  <span>{area.nameEn}</span>
                </span>
              )}
              {category && (
                <span className="rounded-pill bg-veyro-surface-alt px-2 py-0.5">
                  {category.label}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {showFeaturedNote && (
        <p className="mt-3 flex items-start gap-1.5 rounded-control bg-veyro-gold/10 px-3 py-2 text-xs text-veyro-gold">
          <Star className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{creator.featured_note}</span>
        </p>
      )}

      {creator.description && (
        <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-veyro-secondary">
          {creator.description}
        </p>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-4 pt-3.5 text-xs text-veyro-muted">
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {formatCompactCount(creator.subscriber_count)} {subscriberLabel}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {formatCompactCount(creator.readyVideoCount)} {videoLabel}
          </span>
        </span>
      </div>
    </Link>
  );
}
