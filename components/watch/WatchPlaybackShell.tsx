"use client";

import { useState } from "react";
import Link from "next/link";
import SubscribeButton from "@/components/channels/SubscribeButton";
import { Avatar, ErrorState } from "@/components/ui";
import type { WatchVideoData } from "@/features/videos";
import ExpandableDescription from "./ExpandableDescription";
import LikeButton from "./LikeButton";
import VideoPlayer from "./VideoPlayer";

interface WatchPlaybackShellProps {
  video: WatchVideoData;
  isPlaybackReady: boolean;
  isSignedIn: boolean;
  channelName: string;
  channelAvatarUrl: string | null;
  channelHandle: string | null;
  channelHref: string | null;
  uploadDate: string;
}

export default function WatchPlaybackShell({
  video,
  isPlaybackReady,
  isSignedIn,
  channelName,
  channelAvatarUrl,
  channelHandle,
  channelHref,
  uploadDate,
}: WatchPlaybackShellProps) {
  const [overrideState, setOverrideState] = useState<{
    videoId: string;
    viewCount: number;
  } | null>(null);

  const viewCount =
    overrideState && overrideState.videoId === video.id
      ? overrideState.viewCount
      : Math.max(0, video.view_count ?? 0);

  async function handlePlaybackQualified() {
    if (!isPlaybackReady) return;

    try {
      const response = await fetch(`/api/videos/${video.id}/view`, {
        method: "POST",
      });
      if (!response.ok) return;

      const payload = (await response.json().catch(() => null)) as {
        counted?: boolean;
        newViewCount?: number;
      } | null;

      if (payload && typeof payload.newViewCount === "number") {
        setOverrideState({
          videoId: video.id,
          viewCount: Math.max(0, payload.newViewCount),
        });
      }
    } catch {
      // View tracking failures should never interrupt playback
    }
  }

  return (
    <div className="min-w-0">
      {isPlaybackReady && video.playback_url ? (
        <VideoPlayer
          src={video.playback_url}
          poster={video.thumbnail_url}
          title={video.title}
          onPlaybackQualified={handlePlaybackQualified}
        />
      ) : (
        <div className="flex aspect-video items-center justify-center rounded-control border border-white/10 bg-veyro-surface-alt p-6">
          <ErrorState
            title="Playback unavailable"
            message="We could not generate a playback URL for this video right now. Please refresh or try again later."
            action={
              <Link
                href="/"
                className="rounded-control border border-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/10"
              >
                Back to home
              </Link>
            }
          />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-start justify-between gap-2">
        <h1 className="text-xl font-bold leading-snug text-white sm:text-2xl">
          {video.title}
        </h1>

        {video.visibility && video.visibility !== "public" && (
          <span className="rounded-pill border border-white/10 bg-veyro-surface px-3 py-1 text-xs font-medium capitalize text-veyro-secondary">
            {video.visibility}
          </span>
        )}
      </div>

      {/* Channel & engagement actions row */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          {channelHref ? (
            <Link
              href={channelHref}
              aria-label={`Visit ${channelName} channel`}
              className="shrink-0 rounded-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Avatar
                src={channelAvatarUrl}
                alt={`${channelName} avatar`}
                name={channelName}
                size="md"
                ring={!channelAvatarUrl}
              />
            </Link>
          ) : (
            <Avatar
              src={channelAvatarUrl}
              alt={`${channelName} avatar`}
              name={channelName}
              size="md"
              ring={!channelAvatarUrl}
            />
          )}

          <div className="min-w-0">
            {channelHref ? (
              <Link
                href={channelHref}
                className="block truncate text-sm font-semibold text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                {channelName}
              </Link>
            ) : (
              <p className="truncate text-sm font-semibold text-white">
                {channelName}
              </p>
            )}

            {channelHandle && (
              <Link
                href={channelHref ?? "#"}
                className="block truncate text-xs text-veyro-muted hover:text-white"
              >
                @{channelHandle}
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LikeButton
            videoId={video.id}
            initialLiked={Boolean(video.likedByViewer)}
            initialLikeCount={video.like_count ?? 0}
            isSignedIn={isSignedIn}
          />
          <SubscribeButton
            channelId={video.channel_id}
            initialSubscribed={Boolean(video.subscribedByViewer)}
            initialSubscriberCount={video.channelSubscriberCount ?? 0}
            isSignedIn={isSignedIn}
            isOwnChannel={Boolean(video.isOwnChannel)}
          />
        </div>
      </div>

      <ExpandableDescription
        description={video.description}
        viewCount={viewCount}
        uploadDate={uploadDate}
        createdAt={video.created_at}
        category={video.category}
        language={video.language}
        tags={video.tags}
      />
    </div>
  );
}
