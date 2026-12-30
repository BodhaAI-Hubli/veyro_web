import { Calendar, Eye, Film, MapPin, Tag, Users } from "lucide-react";
import {
  getCreatorCategoryBySlug,
  getLocalAreaBySlug,
} from "@/config/hubli-dharwad";
import { formatJoinedDate } from "@/features/channels/channel-v2";
import type { Channel, ChannelStats } from "@/features/channels/types";
import { formatCompactCount, formatSubscribers } from "@/features/videos";

export default function ChannelAboutTab({
  channel,
  stats,
}: {
  channel: Channel;
  stats: ChannelStats;
}) {
  const area = getLocalAreaBySlug(channel.area);
  const category = getCreatorCategoryBySlug(channel.primary_category);
  const joinedDate = formatJoinedDate(channel.created_at);
  const totalCount = stats.videoCount + stats.shortCount;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <section className="space-y-3 rounded-card border border-white/10 bg-veyro-surface p-5">
        <h2 className="text-base font-bold text-white">Description</h2>
        {channel.description?.trim() ? (
          <p className="whitespace-pre-line text-sm leading-6 text-veyro-secondary">
            {channel.description}
          </p>
        ) : (
          <p className="text-sm text-veyro-muted">
            No channel description added yet.
          </p>
        )}
      </section>

      <aside className="space-y-4 rounded-card border border-white/10 bg-veyro-surface p-5">
        <h2 className="text-base font-bold text-white">Channel details</h2>
        <dl className="space-y-3 text-sm">
          {joinedDate && (
            <div className="flex items-center gap-3 text-veyro-secondary">
              <Calendar
                className="h-4 w-4 shrink-0 text-veyro-muted"
                aria-hidden="true"
              />
              <div>
                <dt className="sr-only">Joined</dt>
                <dd>Joined {joinedDate}</dd>
              </div>
            </div>
          )}

          {area && (
            <div className="flex items-center gap-3 text-veyro-secondary">
              <MapPin
                className="h-4 w-4 shrink-0 text-veyro-gold"
                aria-hidden="true"
              />
              <div>
                <dt className="sr-only">Area</dt>
                <dd>
                  {area.nameEn} ({area.nameKn})
                </dd>
              </div>
            </div>
          )}

          {category && (
            <div className="flex items-center gap-3 text-veyro-secondary">
              <Tag
                className="h-4 w-4 shrink-0 text-veyro-coral"
                aria-hidden="true"
              />
              <div>
                <dt className="sr-only">Category</dt>
                <dd>{category.label}</dd>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 text-veyro-secondary">
            <Users
              className="h-4 w-4 shrink-0 text-veyro-muted"
              aria-hidden="true"
            />
            <div>
              <dt className="sr-only">Subscribers</dt>
              <dd>{formatSubscribers(channel.subscriber_count)}</dd>
            </div>
          </div>

          <div className="flex items-center gap-3 text-veyro-secondary">
            <Film
              className="h-4 w-4 shrink-0 text-veyro-muted"
              aria-hidden="true"
            />
            <div>
              <dt className="sr-only">Videos</dt>
              <dd>
                {formatCompactCount(totalCount)}{" "}
                {totalCount === 1 ? "video" : "videos"}
                {stats.shortCount > 0 ? ` (${stats.shortCount} Shorts)` : ""}
              </dd>
            </div>
          </div>

          <div className="flex items-center gap-3 text-veyro-secondary">
            <Eye
              className="h-4 w-4 shrink-0 text-veyro-muted"
              aria-hidden="true"
            />
            <div>
              <dt className="sr-only">Total views</dt>
              <dd>
                {formatCompactCount(stats.totalViews)}{" "}
                {stats.totalViews === 1 ? "view" : "views"}
              </dd>
            </div>
          </div>
        </dl>
      </aside>
    </div>
  );
}
