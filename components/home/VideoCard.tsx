import Link from "next/link";
import { Play } from "lucide-react";

export type FeedChannel = {
  channel_name: string | null;
  handle: string | null;
  avatar_url: string | null;
};

export type FeedVideo = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  language: string | null;
  tags: string[] | null;
  thumbnail_url: string | null;
  created_at: string;
  view_count: number | null;
  channels: FeedChannel | FeedChannel[] | null;
};

function getChannel(video: FeedVideo): FeedChannel | null {
  if (Array.isArray(video.channels)) {
    return video.channels[0] ?? null;
  }

  return video.channels;
}

function formatViews(value: number | null) {
  const views = value ?? 0;

  if (views >= 1_000_000) return `${(views / 1_000_000).toFixed(1)}M views`;
  if (views >= 1_000) return `${(views / 1_000).toFixed(1)}K views`;

  return `${views} views`;
}

function timeAgo(value: string) {
  const timestamp = new Date(value).getTime();

  if (!Number.isFinite(timestamp)) return "";

  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));

  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function VideoCard({ video }: { video: FeedVideo }) {
  const channel = getChannel(video);
  const channelHref = channel?.handle
    ? `/channel/${encodeURIComponent(channel.handle)}`
    : "#";

  return (
    <article className="group min-w-0">
      <Link
        href={`/watch/${video.id}`}
        aria-label={`Watch ${video.title}`}
        className="block"
      >
        <div className="relative aspect-video overflow-hidden rounded-xl border border-white/[0.06] bg-[#1E293B]">
          {video.thumbnail_url ? (
            <img
              src={video.thumbnail_url}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#1E293B] via-[#29233C] to-[#562632]">
              <Play size={36} fill="currentColor" className="text-white/80" />
            </div>
          )}

          <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-2 py-1 text-[10px] font-semibold tracking-wide text-white">
            VEYRO
          </span>

          <div className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/20">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FF4757]/90 text-white opacity-0 transition group-hover:opacity-100">
              <Play size={20} fill="currentColor" />
            </span>
          </div>
        </div>
      </Link>

      <div className="mt-3 flex gap-3">
        <Link
          href={channelHref}
          aria-label={`Visit ${channel?.channel_name ?? "creator"} channel`}
          className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#273146]"
        >
          {channel?.avatar_url ? (
            <img
              src={channel.avatar_url}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#FF4757] to-[#FFA502] text-sm font-bold text-white">
              {(channel?.channel_name ?? "V").charAt(0).toUpperCase()}
            </span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <Link href={`/watch/${video.id}`}>
            <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-white transition group-hover:text-[#FFA502]">
              {video.title}
            </h3>
          </Link>

          <Link
            href={channelHref}
            className="mt-1 block truncate text-xs text-[#94A3B8] hover:text-white"
          >
            {channel?.channel_name ?? "VEYRO Creator"}
          </Link>

          <p className="mt-1 text-xs text-[#94A3B8]">
            {formatViews(video.view_count)} · {timeAgo(video.created_at)}
          </p>

          {video.language && (
            <span className="mt-2 inline-block rounded-md border border-white/10 px-2 py-1 text-[10px] text-[#CBD5E1]">
              {video.language}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
