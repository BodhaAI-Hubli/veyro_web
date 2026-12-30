import type { ReactNode } from "react";
import Image from "next/image";
import { BadgeCheck, MapPin } from "lucide-react";
import { Avatar } from "@/components/ui";
import { getLocalAreaBySlug } from "@/config/hubli-dharwad";
import type { Channel, ChannelStats } from "@/features/channels/types";
import { formatSubscribers } from "@/features/videos";
import ChannelDescriptionToggle from "./ChannelDescriptionToggle";

interface ChannelHeaderProps {
  channel: Channel;
  stats: ChannelStats;
  subscribeSlot: ReactNode;
}

export default function ChannelHeader({
  channel,
  stats,
  subscribeSlot,
}: ChannelHeaderProps) {
  const totalMediaCount = stats.videoCount + stats.shortCount;
  const mediaLabel = `${totalMediaCount} ${
    totalMediaCount === 1 ? "video" : "videos"
  }`;
  const area = getLocalAreaBySlug(channel.area);

  return (
    <header className="space-y-5">
      {/* Banner with fixed responsive height and gradient fallback */}
      <div className="relative h-32 w-full overflow-hidden rounded-card border border-white/[0.07] bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-coral/25 sm:h-44 lg:h-52">
        {channel.banner_url && (
          <Image
            src={channel.banner_url}
            alt={`${channel.channel_name} banner`}
            fill
            priority
            sizes="(max-width: 1280px) 100vw, 1280px"
            unoptimized
            className="object-cover"
          />
        )}
      </div>

      {/* Identity row */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <Avatar
          src={channel.avatar_url}
          alt={`${channel.channel_name} avatar`}
          name={channel.channel_name}
          size="xl"
          ring
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="break-words text-2xl font-bold text-white sm:text-3xl">
              {channel.channel_name}
            </h1>

            {channel.is_verified_local === true && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-pill border border-veyro-gold/40 bg-veyro-gold/15 px-2.5 py-0.5 text-[11px] font-semibold text-veyro-gold">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Local creator</span>
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-veyro-muted sm:text-sm">
            <span>@{channel.handle}</span>
            <span aria-hidden="true">·</span>
            <span>{formatSubscribers(channel.subscriber_count)}</span>
            <span aria-hidden="true">·</span>
            <span>{mediaLabel}</span>
            {area && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-veyro-gold">
                  <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{area.nameEn}</span>
                </span>
              </>
            )}
          </div>

          {channel.description && (
            <ChannelDescriptionToggle description={channel.description} />
          )}
        </div>

        <div className="shrink-0 sm:pt-1">{subscribeSlot}</div>
      </div>
    </header>
  );
}
