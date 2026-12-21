"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flag, RectangleHorizontal } from "lucide-react";
import SubscribeButton from "@/components/channels/SubscribeButton";
import { Avatar, ErrorState } from "@/components/ui";
import type { ListVideoCommentsResult } from "@/features/comments";
import {
  formatSubscribers,
  type FeedVideo,
  type WatchVideoData,
} from "@/features/videos";
import CommentsSection from "./CommentsSection";
import ExpandableDescription from "./ExpandableDescription";
import LikeButton from "./LikeButton";
import RelatedVideosList from "./RelatedVideosList";
import ReportModal from "./ReportModal";
import ShareButton from "./ShareButton";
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
  initialComments: ListVideoCommentsResult;
  relatedVideos?: FeedVideo[];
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
  initialComments,
  relatedVideos = [],
}: WatchPlaybackShellProps) {
  const router = useRouter();
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [subscriberState, setSubscriberState] = useState<{
    channelId: string;
    count: number;
  } | null>(null);
  const [overrideState, setOverrideState] = useState<{
    videoId: string;
    viewCount: number;
  } | null>(null);

  const subscriberCount =
    subscriberState && subscriberState.channelId === video.channel_id
      ? subscriberState.count
      : Math.max(0, video.channelSubscriberCount ?? 0);

  function handleReportClick() {
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/";
      const safeRelative = currentPath.startsWith("/") ? currentPath : "/";
      router.push(`/sign-in?redirect_url=${encodeURIComponent(safeRelative)}`);
      return;
    }
    setReportModalOpen(true);
  }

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

  const playerNode =
    isPlaybackReady && video.playback_url ? (
      <VideoPlayer
        src={video.playback_url}
        poster={video.thumbnail_url}
        title={video.title}
        category={video.category}
        theaterMode={theaterMode}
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
    );

  const detailsAndCommentsNode = (
    <>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
        <h1 className="text-xl font-bold leading-snug text-white sm:text-2xl">
          {video.title}
        </h1>

        {video.visibility && video.visibility !== "public" && (
          <span className="rounded-pill border border-white/10 bg-veyro-surface px-3 py-1 text-xs font-medium capitalize text-veyro-secondary">
            {video.visibility}
          </span>
        )}
      </div>

      {/* YouTube-style metadata bar: channel + subscribe on left, horizontally scrollable actions on right */}
      <div className="mt-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center justify-between gap-3 md:justify-start">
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

              <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-veyro-muted">
                {channelHandle && (
                  <Link
                    href={channelHref ?? "#"}
                    className="truncate hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                  >
                    @{channelHandle}
                  </Link>
                )}
                {channelHandle && <span aria-hidden="true">·</span>}
                <span>{formatSubscribers(subscriberCount)}</span>
              </div>
            </div>
          </div>

          <SubscribeButton
            channelId={video.channel_id}
            initialSubscribed={Boolean(video.subscribedByViewer)}
            initialSubscriberCount={video.channelSubscriberCount ?? 0}
            isSignedIn={isSignedIn}
            isOwnChannel={Boolean(video.isOwnChannel)}
            showSubscriberCount={false}
            onSubscriberCountChange={(count) =>
              setSubscriberState({ channelId: video.channel_id, count })
            }
          />
        </div>

        <div
          role="toolbar"
          aria-label="Video actions"
          className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <LikeButton
            videoId={video.id}
            initialLiked={Boolean(video.likedByViewer)}
            initialLikeCount={video.like_count ?? 0}
            isSignedIn={isSignedIn}
          />

          <ShareButton videoId={video.id} title={video.title} />

          <button
            type="button"
            onClick={() => setTheaterMode((value) => !value)}
            aria-pressed={theaterMode}
            aria-label={theaterMode ? "Exit theater mode" : "Theater mode"}
            className={`hidden h-9 shrink-0 items-center gap-2 rounded-pill border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral lg:inline-flex ${
              theaterMode
                ? "border-veyro-gold/50 bg-veyro-gold/15 text-veyro-gold"
                : "border-white/10 bg-veyro-surface text-white hover:border-white/20 hover:bg-veyro-surface-alt"
            }`}
          >
            <RectangleHorizontal size={15} aria-hidden="true" />
            <span>{theaterMode ? "Default view" : "Theater"}</span>
          </button>

          {!video.isOwnChannel && (
            <button
              type="button"
              onClick={handleReportClick}
              aria-label="Report video"
              className="inline-flex h-9 shrink-0 items-center gap-2 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white transition hover:border-white/20 hover:bg-veyro-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <Flag size={15} aria-hidden="true" />
              <span>Report</span>
            </button>
          )}
        </div>
      </div>

      <ExpandableDescription
        description={video.description}
        viewCount={viewCount}
        uploadDate={uploadDate}
        createdAt={video.created_at}
        category={video.category}
        language={video.language}
        region={video.region}
        tags={video.tags}
      />

      <CommentsSection
        videoId={video.id}
        initialData={initialComments}
        isSignedIn={isSignedIn}
      />

      <ReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        targetType="video"
        targetId={video.id}
      />
    </>
  );

  const relatedNode = (
    <RelatedVideosList
      videos={relatedVideos}
      currentChannelName={channelName}
      currentChannelHandle={channelHandle}
      currentLanguage={video.language}
    />
  );

  if (theaterMode) {
    return (
      <div className="space-y-5">
        <div className="w-full">{playerNode}</div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_336px] lg:items-start xl:grid-cols-[minmax(0,1fr)_384px] 2xl:grid-cols-[minmax(0,1fr)_402px]">
          <div className="min-w-0">{detailsAndCommentsNode}</div>
          {relatedNode}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_336px] lg:items-start xl:grid-cols-[minmax(0,1fr)_384px] 2xl:grid-cols-[minmax(0,1fr)_402px]">
      <div className="min-w-0">
        {playerNode}
        {detailsAndCommentsNode}
      </div>
      {relatedNode}
    </div>
  );
}
