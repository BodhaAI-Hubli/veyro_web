"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RectangleHorizontal } from "lucide-react";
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
import KeyboardShortcutsModal from "./KeyboardShortcutsModal";
import RelatedVideosList from "./RelatedVideosList";
import ReportModal from "./ReportModal";
import VideoPlayer from "./VideoPlayer";
import WatchActionRow from "./WatchActionRow";
import {
  getDefaultAutoplayEnabled,
  pickAutoplayTarget,
  readSavedTheaterMode,
  writeSavedTheaterMode,
} from "./watch-player-utils";

interface WatchPlaybackShellProps {
  video: WatchVideoData;
  isPlaybackReady: boolean;
  isSignedIn: boolean;
  channelName: string;
  channelAvatarUrl: string | null;
  channelHandle: string | null;
  channelHref: string | null;
  uploadDate: string;
  initialStartSeconds?: number | null;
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
  initialStartSeconds = null,
  initialComments,
  relatedVideos = [],
}: WatchPlaybackShellProps) {
  const router = useRouter();
  const playerTimeRef = useRef<() => number>(() => 0);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [autoplayEnabled, setAutoplayEnabled] = useState(true);
  const [subscriberState, setSubscriberState] = useState<{
    channelId: string;
    count: number;
  } | null>(null);
  const [likeOverride, setLikeOverride] = useState<{
    videoId: string;
    likeCount: number;
  } | null>(null);
  const [overrideState, setOverrideState] = useState<{
    videoId: string;
    viewCount: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setTheaterMode(readSavedTheaterMode());
      setAutoplayEnabled(getDefaultAutoplayEnabled());
    });
    return () => {
      active = false;
    };
  }, []);

  const isOwnChannel = Boolean(video.isOwnChannel);
  const autoplayTarget = pickAutoplayTarget(relatedVideos);

  const subscriberCount =
    subscriberState && subscriberState.channelId === video.channel_id
      ? subscriberState.count
      : Math.max(0, video.channelSubscriberCount ?? 0);

  const viewCount =
    overrideState && overrideState.videoId === video.id
      ? overrideState.viewCount
      : Math.max(0, video.view_count ?? 0);

  const likeCount =
    likeOverride && likeOverride.videoId === video.id
      ? likeOverride.likeCount
      : Math.max(0, video.like_count ?? 0);

  function handleToggleTheater() {
    setTheaterMode((prev) => {
      const next = !prev;
      writeSavedTheaterMode(next);
      return next;
    });
  }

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
        videoId={video.id}
        src={video.playback_url}
        poster={video.thumbnail_url}
        title={video.title}
        category={video.category}
        width={video.width}
        height={video.height}
        theaterMode={theaterMode}
        initialStartSeconds={initialStartSeconds}
        autoplayTarget={autoplayTarget}
        autoplayEnabled={autoplayEnabled}
        onAutoplayNavigate={(nextId) => router.push(`/watch/${nextId}`)}
        onPlaybackQualified={handlePlaybackQualified}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        playerTimeRef={playerTimeRef}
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

  const theaterPill = (
    <button
      type="button"
      onClick={handleToggleTheater}
      aria-pressed={theaterMode}
      aria-label={theaterMode ? "Exit theater mode" : "Theater mode"}
      className={`hidden h-10 min-h-10 shrink-0 snap-start items-center gap-2 rounded-pill border px-4 text-xs font-semibold transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral lg:inline-flex ${
        theaterMode
          ? "border-veyro-gold/50 bg-veyro-gold/15 text-veyro-gold"
          : "border-white/10 bg-veyro-surface text-white hover:border-white/20 hover:bg-veyro-surface-alt"
      }`}
    >
      <RectangleHorizontal size={15} aria-hidden="true" />
      <span>{theaterMode ? "Default view" : "Theater"}</span>
    </button>
  );

  const detailsAndCommentsNode = (
    <>
      {/* 1. Title card */}
      <ExpandableDescription
        title={video.title}
        visibility={video.visibility}
        channelHandle={channelHandle}
        channelHref={channelHref}
        description={video.description}
        likeCount={likeCount}
        viewCount={viewCount}
        uploadDate={uploadDate}
        createdAt={video.created_at}
        category={video.category}
        language={video.language}
        region={video.region}
        tags={video.tags}
      />

      {/* 2 & 3. Channel row + horizontally scrollable Action row switched by watch-column container width */}
      <div className="mt-3 flex min-h-10 flex-col gap-3 @[640px]:flex-row @[640px]:items-center @[640px]:justify-between">
        <div className="flex min-h-10 min-w-0 items-center justify-between gap-3 @[640px]:justify-start">
          <div className="flex min-w-0 flex-1 items-center gap-3">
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

            <div className="min-w-0 flex-1">
              {channelHref ? (
                <Link
                  href={channelHref}
                  className="line-clamp-2 min-w-[10ch] break-words text-sm font-semibold leading-snug text-white transition hover:text-veyro-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  {channelName}
                </Link>
              ) : (
                <p className="line-clamp-2 min-w-[10ch] break-words text-sm font-semibold leading-snug text-white">
                  {channelName}
                </p>
              )}

              <p className="mt-0.5 whitespace-nowrap text-xs text-veyro-muted">
                {formatSubscribers(subscriberCount)}
              </p>
            </div>
          </div>

          <SubscribeButton
            channelId={video.channel_id}
            initialSubscribed={Boolean(video.subscribedByViewer)}
            initialSubscriberCount={video.channelSubscriberCount ?? 0}
            isSignedIn={isSignedIn}
            isOwnChannel={isOwnChannel}
            showSubscriberCount={false}
            onSubscriberCountChange={(count) =>
              setSubscriberState({ channelId: video.channel_id, count })
            }
          />
        </div>

        <WatchActionRow
          videoId={video.id}
          title={video.title}
          initialLiked={Boolean(video.likedByViewer)}
          initialLikeCount={video.like_count ?? 0}
          isSignedIn={isSignedIn}
          isOwnChannel={isOwnChannel}
          onReportClick={handleReportClick}
          onOpenShortcuts={() => setShortcutsOpen(true)}
          getCurrentTime={() => playerTimeRef.current()}
          extraPills={theaterPill}
          onLikeStateChange={({ likeCount: updatedLikes }) =>
            setLikeOverride({ videoId: video.id, likeCount: updatedLikes })
          }
        />
      </div>

      <CommentsSection
        videoId={video.id}
        initialData={initialComments}
        isSignedIn={isSignedIn}
      />

      {!isOwnChannel && (
        <ReportModal
          open={reportModalOpen}
          onClose={() => setReportModalOpen(false)}
          targetType="video"
          targetId={video.id}
        />
      )}

      <KeyboardShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </>
  );

  const relatedNode = (
    <RelatedVideosList
      videos={relatedVideos}
      currentChannelName={channelName}
      currentChannelHandle={channelHandle}
      currentLanguage={video.language}
      autoplayEnabled={autoplayEnabled}
      onToggleAutoplay={setAutoplayEnabled}
    />
  );

  if (theaterMode) {
    return (
      <div className="space-y-5">
        <div className="w-full">{playerNode}</div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
          <div className="@container min-w-0">{detailsAndCommentsNode}</div>
          {relatedNode}
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
      <div className="@container min-w-0">
        {playerNode}
        {detailsAndCommentsNode}
      </div>
      {relatedNode}
    </div>
  );
}
