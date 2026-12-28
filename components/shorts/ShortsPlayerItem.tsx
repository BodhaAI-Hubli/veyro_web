"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Flag,
  MapPin,
  MessageSquare,
  MoreVertical,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import SubscribeButton from "@/components/channels/SubscribeButton";
import { Avatar, Button } from "@/components/ui";
import DislikeButton from "@/components/watch/DislikeButton";
import LikeButton from "@/components/watch/LikeButton";
import ReportModal from "@/components/watch/ReportModal";
import SaveButton from "@/components/watch/SaveButton";
import ShareButton from "@/components/watch/ShareButton";
import { LAUNCH_CITY, getLocalAreaBySlug } from "@/config/hubli-dharwad";
import { getRegionBySlug } from "@/config/regions";
import type { ListVideoCommentsResult } from "@/features/comments";
import {
  formatCompactCount,
  formatViews,
  getVideoChannel,
  type ShortFeedItem,
  type VideoReactionValue,
} from "@/features/videos";
import { ShortCommentsSheet, ShortDescriptionSheet } from "./ShortsSheets";
import {
  buildShortPath,
  computeSeekSeconds,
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
  autoAdvance: boolean;
  tabHidden: boolean;
  drawerOpen: boolean;
  issuedAtMs: number | null;
  onToggleMute: () => void;
  onToggleAutoAdvance: () => void;
  onRequestUrlRefresh: (videoId: string) => void;
  onPlaybackFinished: (videoId: string) => void;
  onPlaybackError: (videoId: string) => void;
  onOverlayOpenChange: (videoId: string, open: boolean) => void;
}

const MAX_TICK_STEP_MS = 1_500;
const RAIL_BUTTON_CLASS =
  "h-11 min-h-11 min-w-11 justify-center px-3 shadow-md";

export default function ShortsPlayerItem({
  item,
  role,
  isSignedIn,
  isMuted,
  dataSaver,
  autoAdvance,
  tabHidden,
  drawerOpen,
  issuedAtMs,
  onToggleMute,
  onToggleAutoAdvance,
  onRequestUrlRefresh,
  onPlaybackFinished,
  onPlaybackError,
  onOverlayOpenChange,
}: ShortsPlayerItemProps) {
  const router = useRouter();
  const isActive = role === "current";
  const preloadMode = getShortPreloadMode({ role, dataSaver });
  const allowAutoplay = shouldAutoplayShort({ isActive, dataSaver, tabHidden });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const lastTickMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const qualifiedRef = useRef(false);
  const refreshedForErrorRef = useRef(false);
  const errorReportedRef = useRef(false);
  const viewRequestedRef = useRef(false);
  const tapFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasPlayingBeforeOverlayRef = useRef(false);
  const isDraggingScrubberRef = useRef(false);

  const [isPaused, setIsPaused] = useState(!allowAutoplay);
  const [hasLoadedFrame, setHasLoadedFrame] = useState(false);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const [tapFlash, setTapFlash] = useState<"play" | "pause" | null>(null);
  const [durationSec, setDurationSec] = useState(item.duration_seconds ?? 0);
  const [currentSec, setCurrentSec] = useState(0);
  const [progressPct, setProgressPct] = useState(0);

  const initialReaction: VideoReactionValue =
    item.viewerReaction !== undefined
      ? item.viewerReaction
      : item.likedByViewer
        ? 1
        : 0;
  const [reaction, setReaction] = useState<VideoReactionValue>(initialReaction);
  const [likeCount, setLikeCount] = useState(
    Math.max(0, Math.floor(item.like_count ?? 0)),
  );

  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsData, setCommentsData] =
    useState<ListVideoCommentsResult | null>(null);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [urlRefreshCount, setUrlRefreshCount] = useState(0);

  const localOverlayOpen =
    commentsOpen || descriptionOpen || reportOpen || moreOpen;
  const effectiveOverlayPause = drawerOpen || commentsOpen || descriptionOpen || reportOpen;

  const channel = getVideoChannel(item);
  const channelName = channel?.channel_name ?? "VEYRO Creator";
  const channelHandle = channel?.handle ?? null;
  const channelHref = channelHandle
    ? `/channel/${encodeURIComponent(channelHandle)}`
    : null;
  const district = LAUNCH_CITY.multiDistrictEnabled
    ? getRegionBySlug(item.region)
    : null;
  const localArea = getLocalAreaBySlug(item.area);
  const locationChipLabel = localArea?.nameEn ?? district?.nameEn ?? null;

  const triggerTapFlash = useCallback((state: "play" | "pause") => {
    if (tapFlashTimerRef.current) {
      clearTimeout(tapFlashTimerRef.current);
    }
    setTapFlash(state);
    tapFlashTimerRef.current = setTimeout(() => {
      setTapFlash(null);
    }, 500);
  }, []);

  useEffect(() => {
    return () => {
      if (tapFlashTimerRef.current) {
        clearTimeout(tapFlashTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isActive) return;
    onOverlayOpenChange(item.id, localOverlayOpen);
    return () => {
      onOverlayOpenChange(item.id, false);
    };
  }, [isActive, item.id, localOverlayOpen, onOverlayOpenChange]);

  useEffect(() => {
    if (!moreOpen) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (
        target instanceof Node &&
        moreMenuRef.current &&
        !moreMenuRef.current.contains(target)
      ) {
        setMoreOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMoreOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [moreOpen]);

  useEffect(() => {
    refreshedForErrorRef.current = false;
    errorReportedRef.current = false;
    queueMicrotask(() => {
      setPlaybackFailed(false);
      setHasLoadedFrame(false);
    });
  }, [item.playback_url]);

  // Report missing initial playback URL immediately on mount/activation
  useEffect(() => {
    if (isActive && !item.playback_url && !errorReportedRef.current) {
      errorReportedRef.current = true;
      onPlaybackError(item.id);
    }
  }, [isActive, item.id, item.playback_url, onPlaybackError]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!isActive || tabHidden || effectiveOverlayPause) {
      if (effectiveOverlayPause && !video.paused && !video.ended) {
        wasPlayingBeforeOverlayRef.current = true;
      }
      video.pause();
      lastTickMsRef.current = null;
      return;
    }

    if (shouldRefreshShortUrl(issuedAtMs, Date.now())) {
      onRequestUrlRefresh(item.id);
    }

    const shouldResumeFromOverlay = wasPlayingBeforeOverlayRef.current;
    wasPlayingBeforeOverlayRef.current = false;

    if (shouldResumeFromOverlay || allowAutoplay) {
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
    }
  }, [
    isActive,
    tabHidden,
    effectiveOverlayPause,
    allowAutoplay,
    issuedAtMs,
    item.id,
    item.playback_url,
    onRequestUrlRefresh,
  ]);

  function handleTapVideo() {
    if (!isActive || playbackFailed || !item.playback_url) return;
    const video = videoRef.current;
    if (!video) return;

    if (video.paused || video.ended) {
      void video
        .play()
        .then(() => {
          setIsPaused(false);
          triggerTapFlash("play");
        })
        .catch(() => {
          setIsPaused(true);
        });
    } else {
      video.pause();
      setIsPaused(true);
      triggerTapFlash("pause");
    }
  }

  function handlePlay() {
    setIsPaused(false);
    setHasLoadedFrame(true);
    if (!qualifiedRef.current) {
      lastTickMsRef.current = performance.now();
    }
  }

  function handlePause() {
    setIsPaused(true);
    lastTickMsRef.current = null;
  }

  function handleEnded() {
    setIsPaused(true);
    lastTickMsRef.current = null;
    if (autoAdvance && isActive) {
      onPlaybackFinished(item.id);
    }
  }

  function handleTimeUpdate(event: React.SyntheticEvent<HTMLVideoElement>) {
    if (!isActive) return;
    const video = event.currentTarget;

    if (
      !isDraggingScrubberRef.current &&
      Number.isFinite(video.duration) &&
      video.duration > 0
    ) {
      setDurationSec(video.duration);
      setCurrentSec(video.currentTime);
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
    if (!isActive) return;
    if (!refreshedForErrorRef.current && urlRefreshCount < 1) {
      refreshedForErrorRef.current = true;
      setUrlRefreshCount((c) => c + 1);
      onRequestUrlRefresh(item.id);
      return;
    }

    setPlaybackFailed(true);
    setIsPaused(true);
    if (!errorReportedRef.current) {
      errorReportedRef.current = true;
      onPlaybackError(item.id);
    }
  }

  function handleRetryPlayback() {
    refreshedForErrorRef.current = false;
    errorReportedRef.current = false;
    setPlaybackFailed(false);
    setHasLoadedFrame(false);
    setUrlRefreshCount(0);
    onRequestUrlRefresh(item.id);
  }

  function seekToFraction(clientX: number, rect: DOMRect) {
    const video = videoRef.current;
    if (!video || rect.width <= 0) return;
    const duration =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : durationSec;
    if (duration <= 0) return;

    const fraction = Math.max(
      0,
      Math.min(1, (clientX - rect.left) / rect.width),
    );
    const nextTime = computeSeekSeconds(fraction, duration);
    video.currentTime = nextTime;
    setCurrentSec(nextTime);
    setProgressPct(fraction * 100);
  }

  function handleScrubberKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const video = videoRef.current;
    if (!video) return;
    const duration =
      Number.isFinite(video.duration) && video.duration > 0
        ? video.duration
        : durationSec;
    if (duration <= 0) return;

    if (event.key === "ArrowRight") {
      event.preventDefault();
      const next = Math.min(duration, video.currentTime + 5);
      video.currentTime = next;
      setCurrentSec(next);
      setProgressPct((next / duration) * 100);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const next = Math.max(0, video.currentTime - 5);
      video.currentTime = next;
      setCurrentSec(next);
      setProgressPct((next / duration) * 100);
    }
  }

  const handleOpenComments = useCallback(async () => {
    setDescriptionOpen(false);
    setMoreOpen(false);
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
  }, [commentsData, commentsLoading, item.id]);

  const handleCloseComments = useCallback(() => {
    setCommentsOpen(false);
  }, []);

  const handleCloseDescription = useCallback(() => {
    setDescriptionOpen(false);
  }, []);

  function handleReportClick() {
    setMoreOpen(false);
    if (!isSignedIn) {
      const currentPath =
        typeof window !== "undefined"
          ? `${window.location.pathname}${window.location.search}`
          : buildShortPath(item.id);
      const safeRelative = currentPath.startsWith("/")
        ? currentPath
        : buildShortPath(item.id);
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

  const showDecodingPoster =
    isActive &&
    Boolean(item.playback_url) &&
    !hasLoadedFrame &&
    !playbackFailed &&
    !isPaused;

  return (
    <div
      data-short-id={item.id}
      data-short-role={role}
      aria-hidden={!isActive}
      className={`absolute inset-0 flex items-center justify-center px-0 transition duration-200 motion-reduce:transition-none md:gap-4 md:px-4 ${slotVisibilityClass}`}
    >
      {/* 9:16 Vertical Stage Card */}
      <div className="relative h-full w-full overflow-hidden bg-black md:aspect-[9/16] md:h-full md:w-auto md:max-w-[440px] md:rounded-card md:border md:border-white/10 md:shadow-2xl">
        {/* Poster shown on next slot, Data Saver pause, decoding first frame, or failure */}
        {item.thumbnail_url &&
          (!isActive || showDecodingPoster || (dataSaver && isPaused)) && (
            <Image
              src={item.thumbnail_url}
              alt=""
              aria-hidden="true"
              fill
              sizes="(max-width: 767px) 100vw, 440px"
              unoptimized
              className="pointer-events-none object-cover"
            />
          )}

        {item.playback_url && !playbackFailed ? (
          <video
            ref={videoRef}
            src={item.playback_url}
            poster={item.thumbnail_url || undefined}
            playsInline
            loop={!autoAdvance}
            muted={isMuted}
            preload={preloadMode}
            onClick={handleTapVideo}
            onLoadedData={() => setHasLoadedFrame(true)}
            onCanPlay={() => setHasLoadedFrame(true)}
            onPlay={handlePlay}
            onPause={handlePause}
            onEnded={handleEnded}
            onTimeUpdate={handleTimeUpdate}
            onError={handleVideoError}
            className="h-full w-full cursor-pointer object-contain"
          />
        ) : (
          <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-3 bg-veyro-surface/90 p-6 text-center">
            <p className="text-sm font-semibold text-white">
              Playback unavailable for this Short right now.
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={handleRetryPlayback}
              className="h-11 min-h-11 gap-2 rounded-pill px-5"
            >
              <RotateCcw size={15} aria-hidden="true" />
              <span>Retry</span>
            </Button>
          </div>
        )}

        {/* Decoding first frame loading badge */}
        {showDecodingPoster && (
          <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center">
            <span className="rounded-pill border border-white/15 bg-black/75 px-3 py-1 text-[11px] font-medium text-veyro-secondary">
              Loading Short...
            </span>
          </div>
        )}

        {/* Tap play/pause icon flash */}
        {isActive && tapFlash && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-pill border border-white/20 bg-black/70 text-white shadow-xl">
              {tapFlash === "play" ? (
                <Play size={24} fill="currentColor" className="ml-0.5" aria-hidden="true" />
              ) : (
                <Pause size={24} aria-hidden="true" />
              )}
            </span>
          </div>
        )}

        {/* Clear Play button when paused (including Data Saver autoplay block) */}
        {isActive && isPaused && item.playback_url && !playbackFailed && (
          <button
            type="button"
            onClick={handleTapVideo}
            aria-label={`Play ${item.title}`}
            className="absolute inset-0 z-10 flex items-center justify-center bg-black/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-pill border border-white/20 bg-veyro-coral/95 text-white shadow-xl">
              <Play
                size={26}
                fill="currentColor"
                className="ml-0.5"
                aria-hidden="true"
              />
            </span>
          </button>
        )}

        {/* Top controls: persistent sound toggle & pause/play button */}
        {isActive && (
          <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex items-center justify-between gap-2 pr-28 md:pr-0">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? "Unmute Short" : "Mute Short"}
              className="pointer-events-auto inline-flex h-11 min-h-11 items-center gap-1.5 rounded-pill border border-white/15 bg-black/65 px-3.5 text-xs font-semibold text-white transition hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {isMuted ? (
                <>
                  <VolumeX size={16} aria-hidden="true" />
                  <span>Muted</span>
                </>
              ) : (
                <>
                  <Volume2 size={16} aria-hidden="true" />
                  <span>Sound on</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleTapVideo}
              aria-label={isPaused ? "Resume Short" : "Pause Short"}
              className="pointer-events-auto inline-flex h-11 w-11 min-h-11 items-center justify-center rounded-pill border border-white/15 bg-black/65 text-white transition hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {isPaused ? (
                <Play size={16} fill="currentColor" aria-hidden="true" />
              ) : (
                <Pause size={16} aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        {/* Bottom-left metadata overlay */}
        {isActive && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/50 to-transparent px-4 pb-6 pt-16 pr-20 md:pr-4">
            <div className="pointer-events-auto min-w-0 space-y-2">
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

              <button
                type="button"
                onClick={() => setDescriptionOpen(true)}
                aria-label={`Open description for ${item.title}`}
                className="block w-full rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-white">
                  {item.title}
                </h2>
              </button>

              <div className="flex flex-wrap items-center gap-2 text-[11px] text-veyro-secondary">
                <span>{formatViews(item.view_count)}</span>

                {locationChipLabel && (
                  <span className="inline-flex items-center gap-1 rounded-pill border border-veyro-gold/40 bg-veyro-gold/15 px-2 py-0.5 font-semibold text-veyro-gold">
                    <MapPin size={10} aria-hidden="true" />
                    <span>{locationChipLabel}</span>
                  </span>
                )}

                {item.category && (
                  <span className="rounded-pill border border-veyro-gold/30 bg-veyro-gold/10 px-2 py-0.5 font-semibold text-veyro-gold">
                    {item.category}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Interactive Coral Red playback progress bar */}
        {isActive && (
          <div
            data-shorts-scrubber="true"
            role="slider"
            tabIndex={0}
            aria-label="Seek video progress"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, Math.round(durationSec))}
            aria-valuenow={Math.round(currentSec)}
            onKeyDown={handleScrubberKeyDown}
            onPointerDown={(event) => {
              event.stopPropagation();
              isDraggingScrubberRef.current = true;
              event.currentTarget.setPointerCapture?.(event.pointerId);
              seekToFraction(
                event.clientX,
                event.currentTarget.getBoundingClientRect(),
              );
            }}
            onPointerMove={(event) => {
              if (!isDraggingScrubberRef.current) return;
              seekToFraction(
                event.clientX,
                event.currentTarget.getBoundingClientRect(),
              );
            }}
            onPointerUp={(event) => {
              if (!isDraggingScrubberRef.current) return;
              isDraggingScrubberRef.current = false;
              seekToFraction(
                event.clientX,
                event.currentTarget.getBoundingClientRect(),
              );
            }}
            onPointerCancel={() => {
              isDraggingScrubberRef.current = false;
            }}
            className="group/scrubber absolute inset-x-0 bottom-0 z-30 flex h-6 cursor-pointer touch-none items-end focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <div className="h-1 w-full bg-white/25 transition-[height] duration-150 group-hover/scrubber:h-1.5 motion-reduce:transition-none">
              <div
                className="h-full bg-veyro-coral transition-[width] duration-100 motion-reduce:transition-none"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Right Action Rail: docked bottom-right on mobile with safe-area padding, external on desktop (>= 768px) */}
      {isActive && (
        <div
          aria-label="Short actions"
          className="pointer-events-auto absolute bottom-8 right-2.5 z-20 flex flex-col items-center gap-2.5 pb-[env(safe-area-inset-bottom)] md:static md:mb-3 md:self-end md:pb-0"
        >
          <LikeButton
            videoId={item.id}
            initialLiked={initialReaction === 1}
            initialLikeCount={likeCount}
            isSignedIn={isSignedIn}
            controlledReaction={reaction}
            controlledLikeCount={likeCount}
            onReactionChange={(next) => {
              setReaction(next.reaction);
              setLikeCount(next.likeCount);
            }}
            buttonClassName={RAIL_BUTTON_CLASS}
          />

          <DislikeButton
            videoId={item.id}
            isSignedIn={isSignedIn}
            reaction={reaction}
            currentLikeCount={likeCount}
            onReactionChange={(next) => {
              setReaction(next.reaction);
              setLikeCount(next.likeCount);
            }}
            buttonClassName={RAIL_BUTTON_CLASS}
          />

          <button
            type="button"
            onClick={() => void handleOpenComments()}
            aria-label={`Comments (${formatCompactCount(item.commentCount ?? 0)})`}
            aria-expanded={commentsOpen}
            className="inline-flex h-11 min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-pill border border-white/10 bg-veyro-surface px-3 text-xs font-semibold text-white shadow-md transition hover:border-white/25 hover:bg-veyro-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <MessageSquare size={15} aria-hidden="true" />
            <span>{formatCompactCount(item.commentCount ?? 0)}</span>
          </button>

          <SaveButton
            videoId={item.id}
            initialSaved={Boolean(item.savedByViewer)}
            isSignedIn={isSignedIn}
            buttonClassName={RAIL_BUTTON_CLASS}
          />

          <ShareButton
            videoId={item.id}
            title={item.title}
            path={buildShortPath(item.id)}
            buttonClassName={RAIL_BUTTON_CLASS}
          />

          <div ref={moreMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((open) => !open)}
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-pill border border-white/10 bg-veyro-surface text-white shadow-md transition hover:border-white/25 hover:bg-veyro-surface-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <MoreVertical size={17} aria-hidden="true" />
            </button>

            {moreOpen && (
              <div
                role="menu"
                aria-label="Short settings and actions"
                className="absolute bottom-13 right-0 z-40 w-60 rounded-control border border-white/15 bg-veyro-surface p-1.5 shadow-2xl md:bottom-0 md:left-13 md:right-auto"
              >
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoAdvance}
                  onClick={onToggleAutoAdvance}
                  className="flex min-h-11 w-full items-center justify-between gap-2 rounded-control px-3 py-2 text-left text-xs font-medium text-white transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  <span>Auto-advance when finished</span>
                  <span
                    className={`rounded-pill px-2 py-0.5 text-[10px] font-semibold ${
                      autoAdvance
                        ? "bg-veyro-coral text-white"
                        : "bg-veyro-bg text-veyro-muted"
                    }`}
                  >
                    {autoAdvance ? "On" : "Off"}
                  </span>
                </button>

                {!item.isOwnChannel && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleReportClick}
                    className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 py-2 text-left text-xs font-medium text-veyro-secondary transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                  >
                    <Flag size={14} aria-hidden="true" />
                    <span>Report Short</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Responsive Comments Sheet (bottom sheet on mobile, right panel on desktop) */}
      {isActive && (
        <ShortCommentsSheet
          open={commentsOpen}
          onClose={handleCloseComments}
          item={item}
          isSignedIn={isSignedIn}
          commentsLoading={commentsLoading}
          commentsError={commentsError}
          commentsData={commentsData}
          onRetry={() => {
            setCommentsData(null);
            void handleOpenComments();
          }}
        />
      )}

      {isActive && (
        <ShortDescriptionSheet
          open={descriptionOpen}
          onClose={handleCloseDescription}
          item={item}
          channelName={channelName}
        />
      )}

      <ReportModal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="video"
        targetId={item.id}
      />
    </div>
  );
}
