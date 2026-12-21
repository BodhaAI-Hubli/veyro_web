"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Flag,
  MessageSquare,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import SubscribeButton from "@/components/channels/SubscribeButton";
import { Avatar, Button, Modal, Skeleton } from "@/components/ui";
import CommentsSection from "@/components/watch/CommentsSection";
import LikeButton from "@/components/watch/LikeButton";
import ReportModal from "@/components/watch/ReportModal";
import ShareButton from "@/components/watch/ShareButton";
import type { ListVideoCommentsResult } from "@/features/comments";
import {
  formatViews,
  getVideoChannel,
  type ShortFeedItem,
} from "@/features/videos";
import {
  computeShortViewThresholdMs,
  getShortPreloadMode,
  shouldAutoplayShort,
  shouldRefreshShortUrl,
  type ShortSlotRole,
} from "./shorts-utils";

interface ShortsPlayerItemProps {
  item: ShortFeedItem;
  role: ShortSlotRole;
  isSignedIn: boolean;
  isMuted: boolean;
  dataSaver: boolean;
  tabHidden: boolean;
  issuedAtMs: number | null;
  onToggleMute: () => void;
  onRequestUrlRefresh: (videoId: string) => void;
}

const MAX_TICK_STEP_MS = 1_500;

export default function ShortsPlayerItem({
  item,
  role,
  isSignedIn,
  isMuted,
  dataSaver,
  tabHidden,
  issuedAtMs,
  onToggleMute,
  onRequestUrlRefresh,
}: ShortsPlayerItemProps) {
  const router = useRouter();
  const isActive = role === "current";
  const preloadMode = getShortPreloadMode({ role, dataSaver });
  const allowAutoplay = shouldAutoplayShort({ isActive, dataSaver, tabHidden });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastTickMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const qualifiedRef = useRef(false);
  const refreshedForErrorRef = useRef(false);
  const viewRequestedRef = useRef(false);

  const [isPaused, setIsPaused] = useState(!allowAutoplay);
  const [progressPct, setProgressPct] = useState(0);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsData, setCommentsData] =
    useState<ListVideoCommentsResult | null>(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [urlRefreshCount, setUrlRefreshCount] = useState(0);

  const channel = getVideoChannel(item);
  const channelName = channel?.channel_name ?? "VEYRO Creator";
  const channelHandle = channel?.handle ?? null;
  const channelHref = channelHandle
    ? `/channel/${encodeURIComponent(channelHandle)}`
    : null;

  useEffect(() => {
    refreshedForErrorRef.current = false;
  }, [item.playback_url]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isActive || tabHidden) {
      video.pause();
      lastTickMsRef.current = null;
      return;
    }

    if (shouldRefreshShortUrl(issuedAtMs, Date.now())) {
      onRequestUrlRefresh(item.id);
    }

    if (allowAutoplay) {
      void video.play().catch(() => {
        setIsPaused(true);
      });
    } else {
      video.pause();
    }
  }, [
    isActive,
    tabHidden,
    allowAutoplay,
    issuedAtMs,
    item.id,
    item.playback_url,
    onRequestUrlRefresh,
  ]);

  function handleTapVideo() {
    if (!isActive) return;
    const video = videoRef.current;
    if (!video) return;

    if (video.paused || video.ended) {
      void video
        .play()
        .then(() => {
          setIsPaused(false);
        })
        .catch(() => {
          setIsPaused(true);
        });
    } else {
      video.pause();
      setIsPaused(true);
    }
  }

  function handlePlay() {
    setIsPaused(false);
    if (!qualifiedRef.current) {
      lastTickMsRef.current = performance.now();
    }
  }

  function handlePauseOrEnd() {
    setIsPaused(true);
    lastTickMsRef.current = null;
  }

  function handleTimeUpdate(event: React.SyntheticEvent<HTMLVideoElement>) {
    if (!isActive) return;
    const video = event.currentTarget;

    if (Number.isFinite(video.duration) && video.duration > 0) {
      setProgressPct(
        Math.max(0, Math.min(100, (video.currentTime / video.duration) * 100)),
      );
    }

    if (qualifiedRef.current || viewRequestedRef.current) return;
    if (video.paused || video.ended) {
      lastTickMsRef.current = null;
      return;
    }

    const now = performance.now();
    if (lastTickMsRef.current === null) {
      lastTickMsRef.current = now;
      return;
    }

    const delta = Math.max(
      0,
      Math.min(MAX_TICK_STEP_MS, now - lastTickMsRef.current),
    );
    lastTickMsRef.current = now;
    accumulatedMsRef.current += delta;

    const thresholdMs = computeShortViewThresholdMs(
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : item.duration_seconds,
    );

    if (accumulatedMsRef.current >= thresholdMs) {
      qualifiedRef.current = true;
      viewRequestedRef.current = true;
      void fetch(`/api/videos/${item.id}/view`, { method: "POST" }).catch(
        () => undefined,
      );
    }
  }

  function handleVideoError() {
    if (!isActive || refreshedForErrorRef.current || urlRefreshCount >= 1) {
      return;
    }
    refreshedForErrorRef.current = true;
    setUrlRefreshCount((c) => c + 1);
    onRequestUrlRefresh(item.id);
  }

  async function handleOpenComments() {
    setCommentsOpen(true);
    if (commentsData || commentsLoading) return;

    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const response = await fetch(
        `/api/videos/${item.id}/comments?page=1&pageSize=20`,
      );
      if (!response.ok) {
        setCommentsError("Could not load comments right now.");
        setCommentsLoading(false);
        return;
      }
      const payload = (await response.json()) as {
        comments: ListVideoCommentsResult["comments"];
        totalCount: number;
        page: number;
        pageSize: number;
        hasMore: boolean;
        commentsEnabled: boolean;
        isVideoOwner: boolean;
      };
      setCommentsData({
        status: "ok",
        comments: payload.comments ?? [],
        totalCount: payload.totalCount ?? 0,
        page: payload.page ?? 1,
        pageSize: payload.pageSize ?? 20,
        hasMore: Boolean(payload.hasMore),
        commentsEnabled: payload.commentsEnabled !== false,
        isVideoOwner: Boolean(payload.isVideoOwner),
      });
    } catch {
      setCommentsError("Network error while loading comments.");
    } finally {
      setCommentsLoading(false);
    }
  }

  function handleReportClick() {
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : "/shorts";
      const safeRelative = currentPath.startsWith("/") ? currentPath : "/shorts";
      router.push(`/sign-in?redirect_url=${encodeURIComponent(safeRelative)}`);
      return;
    }
    setReportOpen(true);
  }

  const slotVisibilityClass =
    role === "current"
      ? "opacity-100 translate-y-0 z-10 pointer-events-auto"
      : role === "next"
        ? "opacity-0 translate-y-6 z-0 pointer-events-none"
        : "opacity-0 -translate-y-6 z-0 pointer-events-none";

  return (
    <div
      data-short-id={item.id}
      data-short-role={role}
      aria-hidden={!isActive}
      className={`absolute inset-0 flex items-center justify-center transition duration-200 motion-reduce:transition-none ${slotVisibilityClass}`}
    >
      <div className="relative h-full w-full overflow-hidden bg-black sm:aspect-[9/16] sm:h-full sm:w-auto sm:max-w-full sm:rounded-card sm:border sm:border-white/10 sm:shadow-2xl">
        {/* Next slot shows poster thumbnail clearly without downloading video bytes */}
        {!isActive && item.thumbnail_url && (
          <Image
            src={item.thumbnail_url}
            alt=""
            aria-hidden="true"
            fill
            sizes="420px"
            unoptimized
            className="object-cover"
          />
        )}

        {item.playback_url ? (
          <video
            ref={videoRef}
            src={item.playback_url}
            poster={item.thumbnail_url || undefined}
            playsInline
            loop
            muted={isMuted}
            preload={preloadMode}
            onClick={handleTapVideo}
            onPlay={handlePlay}
            onPause={handlePauseOrEnd}
            onEnded={handlePauseOrEnd}
            onTimeUpdate={handleTimeUpdate}
            onError={handleVideoError}
            className="h-full w-full cursor-pointer object-contain"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-veyro-surface p-6 text-center text-sm text-veyro-muted">
            Playback unavailable for this Short right now.
          </div>
        )}

        {/* Tap-to-play / pause visual center button when paused */}
        {isActive && isPaused && item.playback_url && (
          <button
            type="button"
            onClick={handleTapVideo}
            aria-label={`Play ${item.title}`}
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-pill border border-white/20 bg-veyro-coral/90 text-white shadow-xl">
              <Play size={26} fill="currentColor" className="ml-0.5" aria-hidden="true" />
            </span>
          </button>
        )}

        {/* Top-left sound & pause status controls */}
        {isActive && (
          <div className="absolute left-3 right-3 top-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute Short" : "Mute Short"}
              className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/15 bg-black/60 px-3 text-xs font-semibold text-white transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {isMuted ? (
                <>
                  <VolumeX size={15} aria-hidden="true" />
                  <span>Muted</span>
                </>
              ) : (
                <>
                  <Volume2 size={15} aria-hidden="true" />
                  <span>Sound on</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleTapVideo}
              aria-label={isPaused ? "Resume Short" : "Pause Short"}
              className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-pill border border-white/15 bg-black/60 text-white transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {isPaused ? (
                <Play size={15} fill="currentColor" aria-hidden="true" />
              ) : (
                <Pause size={15} aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        {/* Bottom gradient info + actions rail */}
        {isActive && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end justify-between gap-3 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-4 pb-5 pt-16">
            <div className="pointer-events-auto min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                {channelHref ? (
                  <Link
                    href={channelHref}
                    className="flex min-w-0 items-center gap-2 rounded-pill focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                  >
                    <Avatar
                      src={channel?.avatar_url}
                      alt={`${channelName} avatar`}
                      name={channelName}
                      size="sm"
                      ring={!channel?.avatar_url}
                    />
                    <span className="truncate text-sm font-semibold text-white">
                      {channelHandle ? `@${channelHandle}` : channelName}
                    </span>
                  </Link>
                ) : (
                  <span className="truncate text-sm font-semibold text-white">
                    {channelName}
                  </span>
                )}

                <SubscribeButton
                  channelId={item.channel_id}
                  initialSubscribed={Boolean(item.subscribedByViewer)}
                  initialSubscriberCount={item.channelSubscriberCount ?? 0}
                  isSignedIn={isSignedIn}
                  isOwnChannel={Boolean(item.isOwnChannel)}
                  showSubscriberCount={false}
                />
              </div>

              <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-white">
                {item.title}
              </h2>

              <p className="text-[11px] text-slate-300">
                {formatViews(item.view_count)}
              </p>
            </div>

            {/* Right vertical engagement column */}
            <div className="pointer-events-auto flex shrink-0 flex-col items-end gap-2.5">
              <LikeButton
                videoId={item.id}
                initialLiked={Boolean(item.likedByViewer)}
                initialLikeCount={item.like_count ?? 0}
                isSignedIn={isSignedIn}
              />

              <button
                type="button"
                onClick={handleOpenComments}
                aria-label={`Comments (${item.commentCount ?? 0})`}
                className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/15 bg-veyro-surface/90 px-3.5 text-xs font-semibold text-white transition hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <MessageSquare size={15} aria-hidden="true" />
                <span>{item.commentCount ?? 0}</span>
              </button>

              <ShareButton
                videoId={item.id}
                title={item.title}
                path={`/shorts?v=${item.id}`}
              />

              {!item.isOwnChannel && (
                <button
                  type="button"
                  onClick={handleReportClick}
                  aria-label="Report Short"
                  className="inline-flex h-9 items-center gap-1.5 rounded-pill border border-white/15 bg-veyro-surface/90 px-3.5 text-xs font-semibold text-white transition hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  <Flag size={15} aria-hidden="true" />
                  <span>Report</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Bottom playback progress bar */}
        {isActive && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 z-30 h-1 bg-white/20"
          >
            <div
              className="h-full bg-veyro-coral transition-[width] duration-150 motion-reduce:transition-none"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </div>

      {/* Comments sheet modal */}
      <Modal
        open={commentsOpen}
        onClose={() => setCommentsOpen(false)}
        title="Comments"
        description={item.title}
      >
        <div className="max-h-[65vh] overflow-y-auto pr-1">
          {commentsLoading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : commentsError ? (
            <div className="py-4 text-center text-sm text-veyro-coral">
              {commentsError}
              <div className="mt-3">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setCommentsData(null);
                    void handleOpenComments();
                  }}
                >
                  Retry
                </Button>
              </div>
            </div>
          ) : commentsData ? (
            <CommentsSection
              videoId={item.id}
              initialData={commentsData}
              isSignedIn={isSignedIn}
            />
          ) : null}
        </div>
      </Modal>

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="video"
        targetId={item.id}
      />
    </div>
  );
}
