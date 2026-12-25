"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type MutableRefObject } from "react";
import { AlertTriangle, FastForward, Play, RotateCcw, Settings, X } from "lucide-react";
import videojs from "video.js";
import type Player from "video.js/dist/types/player";
import "video.js/dist/video-js.css";
import { Button } from "@/components/ui";
import {
  formatDurationBadge,
  getVideoChannel,
  type FeedVideo,
} from "@/features/videos";
import {
  ALLOWED_PLAYBACK_RATES,
  RESUME_SAVE_INTERVAL_MS,
  clampStartTimeSeconds,
  classifyVideoAspectRatio,
  clearSavedResumePosition,
  readSavedPlaybackRate,
  readSavedResumePosition,
  shouldIgnoreWatchShortcut,
  writeSavedPlaybackRate,
  writeSavedResumePosition,
  type PlaybackRate,
} from "./watch-player-utils";

type VideoPlayerProps = {
  videoId?: string;
  src: string;
  poster?: string | null;
  title: string;
  category?: string | null;
  width?: number | null;
  height?: number | null;
  theaterMode?: boolean;
  initialStartSeconds?: number | null;
  initialResumeSeconds?: number | null;
  autoplayTarget?: FeedVideo | null;
  autoplayEnabled?: boolean;
  onToggleAutoplay?: (enabled: boolean) => void;
  onAutoplayNavigate?: (nextVideoId: string) => void;
  onPlaybackQualified?: () => void;
  onProgressSync?: (payload: {
    progressSeconds: number;
    durationSeconds: number | null;
    reason: "interval" | "pause" | "pagehide" | "ended";
  }) => void;
  onOpenShortcuts?: () => void;
  playerTimeRef?: MutableRefObject<() => number>;
};

const QUALIFIED_PLAYBACK_MS = 5_000;
const MAX_TICK_STEP_MS = 1_500;
const AUTOPLAY_COUNTDOWN_SECONDS = 5;

function hasValidDimensions(
  width: number | null | undefined,
  height: number | null | undefined,
): boolean {
  return (
    typeof width === "number" &&
    typeof height === "number" &&
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width > 0 &&
    height > 0
  );
}

function subscribeDataSaver(onStoreChange: () => void) {
  window.addEventListener("veyro:data-saver-change", onStoreChange);
  return () => {
    window.removeEventListener("veyro:data-saver-change", onStoreChange);
  };
}

function getClientDataSaverSnapshot(): boolean {
  try {
    if (window.localStorage.getItem("veyro-data-saver") === "true") {
      return true;
    }
  } catch {
    // Ignore storage access errors
  }
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  return nav.connection?.saveData === true;
}

function getServerDataSaverSnapshot(): boolean {
  return false;
}

export default function VideoPlayer({
  videoId = "",
  src,
  poster,
  title,
  category,
  width,
  height,
  theaterMode = false,
  initialStartSeconds = null,
  initialResumeSeconds = null,
  autoplayTarget = null,
  autoplayEnabled = false,
  onToggleAutoplay,
  onAutoplayNavigate,
  onPlaybackQualified,
  onProgressSync,
  onOpenShortcuts,
  playerTimeRef,
}: VideoPlayerProps) {
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<Player | null>(null);
  const ssrVideoRef = useRef<HTMLVideoElement | null>(null);
  const settingsContainerRef = useRef<HTMLDivElement | null>(null);

  const onPlaybackQualifiedRef = useRef(onPlaybackQualified);
  const onProgressSyncRef = useRef(onProgressSync);
  const onOpenShortcutsRef = useRef(onOpenShortcuts);
  const onAutoplayNavigateRef = useRef(onAutoplayNavigate);
  const autoplayTargetRef = useRef(autoplayTarget);
  const autoplayEnabledRef = useRef(autoplayEnabled);
  const initialStartSecondsRef = useRef(initialStartSeconds);

  const lastTickMsRef = useRef<number | null>(null);
  const lastResumeSaveMsRef = useRef<number>(0);
  const accumulatedMsRef = useRef(0);
  const qualifiedRef = useRef(false);
  const lastMutedRef = useRef<boolean | null>(null);
  const urlRefreshAttemptedRef = useRef(false);
  const pendingRestoreTimeRef = useRef<number | null>(null);

  const dataSaverOn = useSyncExternalStore(
    subscribeDataSaver,
    getClientDataSaverSnapshot,
    getServerDataSaverSnapshot,
  );

  const [hasStarted, setHasStarted] = useState(false);
  const [vjsReady, setVjsReady] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<PlaybackRate>(1);
  const [refreshedSrcState, setRefreshedSrcState] = useState<{
    baseSrc: string;
    refreshedSrc: string;
  } | null>(null);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [retrying, setRetrying] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [autoplayCountdown, setAutoplayCountdown] = useState<number | null>(
    null,
  );
  const [resumePromptSeconds, setResumePromptSeconds] = useState<number | null>(
    null,
  );
  const [detectedDimensions, setDetectedDimensions] = useState<{
    src: string;
    width: number;
    height: number;
  } | null>(null);

  const activeSrc =
    refreshedSrcState && refreshedSrcState.baseSrc === src
      ? refreshedSrcState.refreshedSrc
      : src;

  const activeWidth = hasValidDimensions(width, height)
    ? width
    : detectedDimensions?.src === activeSrc
      ? detectedDimensions.width
      : null;

  const activeHeight = hasValidDimensions(width, height)
    ? height
    : detectedDimensions?.src === activeSrc
      ? detectedDimensions.height
      : null;

  const aspectCategory = classifyVideoAspectRatio(activeWidth, activeHeight);
  const isAmbientStage = aspectCategory !== "landscape";

  useEffect(() => {
    onPlaybackQualifiedRef.current = onPlaybackQualified;
  }, [onPlaybackQualified]);

  useEffect(() => {
    onProgressSyncRef.current = onProgressSync;
  }, [onProgressSync]);

  useEffect(() => {
    onOpenShortcutsRef.current = onOpenShortcuts;
  }, [onOpenShortcuts]);

  useEffect(() => {
    onAutoplayNavigateRef.current = onAutoplayNavigate;
  }, [onAutoplayNavigate]);

  useEffect(() => {
    autoplayTargetRef.current = autoplayTarget;
  }, [autoplayTarget]);

  useEffect(() => {
    autoplayEnabledRef.current = autoplayEnabled;
  }, [autoplayEnabled]);

  useEffect(() => {
    initialStartSecondsRef.current = initialStartSeconds;
  }, [initialStartSeconds]);

  useEffect(() => {
    if (!playerTimeRef) return;
    playerTimeRef.current = () => {
      const player = playerRef.current;
      if (player && !player.isDisposed()) {
        return player.currentTime() ?? 0;
      }
      return ssrVideoRef.current?.currentTime ?? 0;
    };
  }, [playerTimeRef]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setPlaybackRate(readSavedPlaybackRate());
      if (
        !videoId ||
        (initialStartSeconds !== null && initialStartSeconds !== undefined)
      ) {
        setResumePromptSeconds(null);
        return;
      }
      if (
        typeof initialResumeSeconds === "number" &&
        Number.isFinite(initialResumeSeconds) &&
        initialResumeSeconds >= 5
      ) {
        setResumePromptSeconds(Math.floor(initialResumeSeconds));
        return;
      }
      setResumePromptSeconds(readSavedResumePosition(videoId));
    });
    return () => {
      active = false;
    };
  }, [videoId, initialStartSeconds, initialResumeSeconds]);

  useEffect(() => {
    if (!settingsOpen) return;
    function handlePointerDown(event: PointerEvent) {
      if (
        settingsContainerRef.current &&
        event.target instanceof Node &&
        !settingsContainerRef.current.contains(event.target)
      ) {
        setSettingsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSettingsOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [settingsOpen]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || player.isDisposed()) return;

    if (isAmbientStage) {
      player.addClass("vjs-veyro-ambient");
    } else {
      player.removeClass("vjs-veyro-ambient");
    }
  }, [isAmbientStage, vjsReady]);

  async function attemptRefreshSignedUrl(): Promise<boolean> {
    if (!videoId || urlRefreshAttemptedRef.current) {
      return false;
    }
    urlRefreshAttemptedRef.current = true;

    try {
      const response = await fetch(`/api/videos/${videoId}/playback`, {
        cache: "no-store",
      });
      if (!response.ok) return false;
      const payload = (await response.json().catch(() => null)) as {
        playbackUrl?: string;
      } | null;

      if (!payload?.playbackUrl) return false;
      setPlaybackError(null);
      setRefreshedSrcState({
        baseSrc: src,
        refreshedSrc: payload.playbackUrl,
      });
      return true;
    } catch {
      return false;
    }
  }

  useEffect(() => {
    const host = playerHostRef.current;
    if (!host) return;

    let cancelled = false;
    host.replaceChildren();
    lastTickMsRef.current = null;
    lastResumeSaveMsRef.current = 0;
    accumulatedMsRef.current = 0;
    qualifiedRef.current = false;

    const videoEl = document.createElement("video-js");
    videoEl.className = "video-js vjs-veyro h-full w-full";
    videoEl.setAttribute("playsinline", "true");
    videoEl.setAttribute("aria-label", title);
    host.appendChild(videoEl);

    const player = videojs(videoEl, {
      controls: true,
      autoplay: false,
      preload: "metadata",
      fill: true,
      responsive: true,
      playsinline: true,
      bigPlayButton: false,
      playbackRates: [...ALLOWED_PLAYBACK_RATES],
      poster: poster || undefined,
      sources: [{ src: activeSrc, type: "video/mp4" }],
      controlBar: {
        pictureInPictureToggle: true,
        playbackRateMenuButton: false,
        subsCapsButton: false,
        chaptersButton: false,
        descriptionsButton: false,
        audioTrackButton: false,
      },
      userActions: {
        hotkeys: false,
      },
    });

    playerRef.current = player;

    player.ready(() => {
      if (cancelled) return;
      const savedRate = readSavedPlaybackRate();
      if (savedRate !== 1) {
        player.playbackRate(savedRate);
      }
      lastMutedRef.current = Boolean(player.muted());
      queueMicrotask(() => {
        if (!cancelled) {
          setPlaybackError(null);
          setVjsReady(true);
        }
      });
    });

    player.on("loadedmetadata", () => {
      if (cancelled) return;
      const videoWidth = player.videoWidth();
      const videoHeight = player.videoHeight();
      if (hasValidDimensions(videoWidth, videoHeight)) {
        setDetectedDimensions({
          src: activeSrc,
          width: videoWidth,
          height: videoHeight,
        });
      }

      if (pendingRestoreTimeRef.current !== null) {
        const restored = clampStartTimeSeconds(
          pendingRestoreTimeRef.current,
          player.duration(),
        );
        pendingRestoreTimeRef.current = null;
        if (restored !== null && restored > 0) {
          player.currentTime(restored);
        }
        return;
      }

      const startAt = clampStartTimeSeconds(
        initialStartSecondsRef.current,
        player.duration(),
      );
      if (startAt !== null && startAt > 0) {
        player.currentTime(startAt);
      }
    });

    player.on("ratechange", () => {
      if (cancelled) return;
      const rate = player.playbackRate();
      if (
        typeof rate === "number" &&
        ALLOWED_PLAYBACK_RATES.includes(rate as PlaybackRate)
      ) {
        setPlaybackRate(rate as PlaybackRate);
        writeSavedPlaybackRate(rate);
      }
    });

    player.on("volumechange", () => {
      if (cancelled) return;
      const nextMuted = Boolean(player.muted());
      if (lastMutedRef.current !== null && lastMutedRef.current !== nextMuted) {
        setLiveAnnouncement(nextMuted ? "Muted" : "Unmuted");
      }
      lastMutedRef.current = nextMuted;
    });

    player.on("play", () => {
      if (cancelled) return;
      setHasStarted(true);
      setPlaybackError(null);
      setAutoplayCountdown(null);
      setLiveAnnouncement("Playing");
      if (!qualifiedRef.current) {
        lastTickMsRef.current = performance.now();
      }
    });

    player.on("pause", () => {
      lastTickMsRef.current = null;
      if (!cancelled && !player.ended()) {
        setLiveAnnouncement("Paused");
        const currentTime = player.currentTime() ?? 0;
        const duration = player.duration() ?? 0;
        if (videoId && Number.isFinite(currentTime) && currentTime > 0) {
          onProgressSyncRef.current?.({
            progressSeconds: Math.floor(currentTime),
            durationSeconds:
              Number.isFinite(duration) && duration > 0
                ? Math.floor(duration)
                : null,
            reason: "pause",
          });
        }
      }
    });

    player.on("ended", () => {
      lastTickMsRef.current = null;
      if (cancelled) return;

      if (videoId) {
        clearSavedResumePosition(videoId);
        setResumePromptSeconds(null);
        const duration = player.duration() ?? 0;
        onProgressSyncRef.current?.({
          progressSeconds:
            Number.isFinite(duration) && duration > 0
              ? Math.floor(duration)
              : 0,
          durationSeconds:
            Number.isFinite(duration) && duration > 0
              ? Math.floor(duration)
              : null,
          reason: "ended",
        });
      }

      if (autoplayEnabledRef.current && autoplayTargetRef.current) {
        setAutoplayCountdown(AUTOPLAY_COUNTDOWN_SECONDS);
      }
    });

    player.on("error", () => {
      if (cancelled) return;
      const resumeAt = player.currentTime() ?? 0;
      if (Number.isFinite(resumeAt) && resumeAt > 0) {
        pendingRestoreTimeRef.current = resumeAt;
      }

      void (async () => {
        if (videoId && !urlRefreshAttemptedRef.current) {
          urlRefreshAttemptedRef.current = true;
          try {
            const response = await fetch(`/api/videos/${videoId}/playback`, {
              cache: "no-store",
            });
            const payload = (await response.json().catch(() => null)) as {
              playbackUrl?: string;
            } | null;

            if (!cancelled && response.ok && payload?.playbackUrl) {
              setPlaybackError(null);
              setRefreshedSrcState({
                baseSrc: src,
                refreshedSrc: payload.playbackUrl,
              });
              return;
            }
          } catch {
            // Fall through to error display below
          }
        }

        if (!cancelled) {
          setPlaybackError(
            "Playback failed or the video link expired. Retry to load a fresh link.",
          );
        }
      })();
    });

    player.on("timeupdate", () => {
      if (cancelled) return;

      const currentTime = player.currentTime() ?? 0;
      const duration = player.duration() ?? 0;
      const now = performance.now();

      if (
        videoId &&
        !player.paused() &&
        now - lastResumeSaveMsRef.current >= RESUME_SAVE_INTERVAL_MS
      ) {
        lastResumeSaveMsRef.current = now;
        const outcome = writeSavedResumePosition(videoId, currentTime, duration);
        if (outcome === "cleared") {
          setResumePromptSeconds(null);
        }
        if (Number.isFinite(currentTime) && currentTime > 0) {
          onProgressSyncRef.current?.({
            progressSeconds: Math.floor(currentTime),
            durationSeconds:
              Number.isFinite(duration) && duration > 0
                ? Math.floor(duration)
                : null,
            reason: "interval",
          });
        }
      }

      if (qualifiedRef.current || !onPlaybackQualifiedRef.current) {
        return;
      }

      if (player.paused() || player.ended()) {
        lastTickMsRef.current = null;
        return;
      }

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

      const requiredMs =
        typeof duration === "number" &&
        Number.isFinite(duration) &&
        duration > 0 &&
        duration < 5
          ? Math.max(1_000, Math.floor(duration * 800))
          : QUALIFIED_PLAYBACK_MS;

      if (accumulatedMsRef.current >= requiredMs) {
        qualifiedRef.current = true;
        onPlaybackQualifiedRef.current();
      }
    });

    function handlePageHide() {
      if (cancelled || !videoId) return;
      if (player.isDisposed()) return;
      const currentTime = player.currentTime() ?? 0;
      const duration = player.duration() ?? 0;
      if (Number.isFinite(currentTime) && currentTime > 0) {
        onProgressSyncRef.current?.({
          progressSeconds: Math.floor(currentTime),
          durationSeconds:
            Number.isFinite(duration) && duration > 0
              ? Math.floor(duration)
              : null,
          reason: "pagehide",
        });
      }
    }

    window.addEventListener("pagehide", handlePageHide);

    return () => {
      cancelled = true;
      window.removeEventListener("pagehide", handlePageHide);
      playerRef.current = null;
      if (!player.isDisposed()) {
        player.dispose();
      }
      host.replaceChildren();
    };
  }, [activeSrc, src, title, poster, videoId]);

  useEffect(() => {
    if (autoplayCountdown === null) return;

    if (autoplayCountdown <= 0) {
      const target = autoplayTargetRef.current;
      if (target && onAutoplayNavigateRef.current) {
        onAutoplayNavigateRef.current(target.id);
      }
      return;
    }

    const timer = setTimeout(() => {
      setAutoplayCountdown((value) =>
        value === null ? null : Math.max(0, value - 1),
      );
    }, 1_000);

    return () => clearTimeout(timer);
  }, [autoplayCountdown]);

  useEffect(() => {
    function seekBy(deltaSeconds: number) {
      const player = playerRef.current;
      if (player && !player.isDisposed()) {
        const duration = player.duration();
        const current = player.currentTime() ?? 0;
        const max =
          typeof duration === "number" && Number.isFinite(duration) && duration > 0
            ? duration
            : Number.POSITIVE_INFINITY;
        player.currentTime(Math.max(0, Math.min(max, current + deltaSeconds)));
        return;
      }

      const fallback = ssrVideoRef.current;
      if (fallback) {
        fallback.currentTime = Math.max(
          0,
          fallback.currentTime + deltaSeconds,
        );
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (shouldIgnoreWatchShortcut(event.target)) return;

      const player = playerRef.current;
      const fallback = ssrVideoRef.current;

      if (event.key === "?") {
        event.preventDefault();
        onOpenShortcutsRef.current?.();
        return;
      }

      const lowerKey = event.key.toLowerCase();

      if (event.code === "Space" || lowerKey === "k") {
        event.preventDefault();
        setHasStarted(true);
        if (player && !player.isDisposed()) {
          if (player.paused()) {
            void player.play();
          } else {
            player.pause();
          }
        } else if (fallback) {
          if (fallback.paused) {
            void fallback.play();
          } else {
            fallback.pause();
          }
        }
        return;
      }

      if (lowerKey === "j") {
        event.preventDefault();
        seekBy(-10);
        return;
      }

      if (lowerKey === "l") {
        event.preventDefault();
        seekBy(10);
        return;
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        seekBy(-5);
        return;
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        seekBy(5);
        return;
      }

      if (lowerKey === "m") {
        event.preventDefault();
        if (player && !player.isDisposed()) {
          player.muted(!player.muted());
        } else if (fallback) {
          fallback.muted = !fallback.muted;
          setLiveAnnouncement(fallback.muted ? "Muted" : "Unmuted");
        }
        return;
      }

      if (lowerKey === "f") {
        event.preventDefault();
        if (player && !player.isDisposed()) {
          if (player.isFullscreen()) {
            void player.exitFullscreen();
          } else {
            void player.requestFullscreen();
          }
        }
        return;
      }

      if (!event.shiftKey && event.key >= "0" && event.key <= "9") {
        event.preventDefault();
        const fraction = Number(event.key) / 10;
        if (player && !player.isDisposed()) {
          const duration = player.duration();
          if (
            typeof duration === "number" &&
            Number.isFinite(duration) &&
            duration > 0
          ) {
            player.currentTime(duration * fraction);
          }
        } else if (fallback && Number.isFinite(fallback.duration)) {
          fallback.currentTime = fallback.duration * fraction;
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  function handlePosterPlayClick() {
    setHasStarted(true);
    const player = playerRef.current;
    if (player && !player.isDisposed()) {
      const playPromise = player.play();
      if (playPromise && typeof playPromise.catch === "function") {
        void playPromise.catch(() => {
          // Keep controls accessible if playback requires another interaction
        });
      }
      return;
    }

    const fallbackVideo = ssrVideoRef.current;
    if (fallbackVideo) {
      void fallbackVideo.play().catch(() => {
        // Keep native controls accessible if playback requires another interaction
      });
    }
  }

  function handleResumeClick() {
    if (resumePromptSeconds === null) return;
    const targetSeconds = resumePromptSeconds;
    setResumePromptSeconds(null);
    setHasStarted(true);

    const player = playerRef.current;
    if (player && !player.isDisposed()) {
      const clamped = clampStartTimeSeconds(targetSeconds, player.duration());
      player.currentTime(clamped ?? targetSeconds);
      void player.play();
      return;
    }

    const fallback = ssrVideoRef.current;
    if (fallback) {
      fallback.currentTime = targetSeconds;
      void fallback.play();
    }
  }

  function handleSpeedChange(nextRate: PlaybackRate) {
    setPlaybackRate(nextRate);
    writeSavedPlaybackRate(nextRate);
    const player = playerRef.current;
    if (player && !player.isDisposed()) {
      player.playbackRate(nextRate);
    }
    if (ssrVideoRef.current) {
      ssrVideoRef.current.playbackRate = nextRate;
    }
    setLiveAnnouncement(`Playback speed ${nextRate}x`);
  }

  async function handleRetryPlayback() {
    if (retrying) return;
    setRetrying(true);
    setPlaybackError(null);
    urlRefreshAttemptedRef.current = false;

    const refreshed = await attemptRefreshSignedUrl();
    if (!refreshed) {
      const player = playerRef.current;
      if (player && !player.isDisposed()) {
        player.src({ src: activeSrc, type: "video/mp4" });
        void player.play();
      } else if (!videoId) {
        setPlaybackError("Could not reload video playback.");
      }
    }
    setRetrying(false);
  }

  const stageAspectClass = isAmbientStage
    ? "aspect-square sm:aspect-[5/4] max-h-[70dvh]"
    : "aspect-video";

  const safePosterUrl = poster ? poster.replace(/"/g, "%22") : null;
  const resumeLabel =
    resumePromptSeconds !== null
      ? (formatDurationBadge(resumePromptSeconds) ?? "0:05")
      : null;
  const autoplayChannelName = autoplayTarget
    ? (getVideoChannel(autoplayTarget)?.channel_name ?? "VEYRO Creator")
    : null;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-card border border-white/10 bg-black ${stageAspectClass} ${
        theaterMode ? "lg:max-h-[76vh]" : ""
      }`}
      aria-label={`Video player: ${title}`}
    >
      {/* Screen-reader live playback announcements */}
      <div role="status" aria-live="polite" className="sr-only">
        {liveAnnouncement}
      </div>

      {/* Single CSS-only ambient backdrop for vertical/square videos; zero blur on the video itself */}
      {isAmbientStage &&
        (safePosterUrl ? (
          <div
            aria-hidden="true"
            style={{ backgroundImage: `url("${safePosterUrl}")` }}
            className="pointer-events-none absolute inset-0 scale-110 bg-cover bg-center opacity-50 blur-2xl brightness-50 motion-reduce:scale-100 motion-reduce:opacity-30 motion-reduce:blur-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-veyro-surface via-veyro-bg to-veyro-coral/25"
          />
        ))}

      {/* Top player chrome: Data Saver indicator + Settings popover (speed & autoplay only) */}
      <div
        ref={settingsContainerRef}
        className="pointer-events-none absolute right-3 top-3 z-30 flex items-center gap-2"
      >
        {dataSaverOn && (
          <span className="rounded-pill border border-veyro-gold/40 bg-veyro-popover px-2.5 py-1 text-[11px] font-medium text-veyro-gold">
            Data Saver on
          </span>
        )}

        <div className="relative pointer-events-auto">
          <button
            type="button"
            onClick={() => setSettingsOpen((open) => !open)}
            aria-label="Playback settings"
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-pill border border-white/15 bg-veyro-popover/90 text-white transition hover:border-white/30 hover:bg-veyro-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <Settings size={17} aria-hidden="true" />
          </button>

          {settingsOpen && (
            <div
              role="dialog"
              aria-label="Playback settings"
              className="absolute right-0 top-12 w-64 rounded-card border border-white/15 bg-veyro-popover p-3.5 shadow-2xl"
            >
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-semibold text-white">
                    Playback speed
                  </p>
                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    {ALLOWED_PLAYBACK_RATES.map((rate) => {
                      const active = playbackRate === rate;
                      return (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => handleSpeedChange(rate)}
                          aria-pressed={active}
                          className={`min-h-10 rounded-control border text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                            active
                              ? "border-veyro-coral bg-veyro-coral text-white"
                              : "border-white/10 bg-veyro-surface text-veyro-secondary hover:text-white"
                          }`}
                        >
                          {rate}x
                        </button>
                      );
                    })}
                  </div>
                </div>

                {onToggleAutoplay && (
                  <div className="flex items-center justify-between border-t border-white/[0.08] pt-3">
                    <span className="text-xs font-semibold text-white">
                      Autoplay next
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={autoplayEnabled}
                      aria-label="Autoplay next video"
                      onClick={() => onToggleAutoplay(!autoplayEnabled)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-pill transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                        autoplayEnabled ? "bg-veyro-coral" : "bg-veyro-surface"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-pill bg-white transition ${
                          autoplayEnabled ? "translate-x-6" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Full-stage player host so controls always span the full stage width */}
      <div className="relative z-10 h-full w-full">
        <div
          ref={playerHostRef}
          data-vjs-player
          className="h-full w-full"
        />

        {!vjsReady && (
          <video
            ref={ssrVideoRef}
            src={activeSrc}
            poster={poster || undefined}
            controls
            playsInline
            preload="metadata"
            className={`absolute inset-0 h-full w-full object-contain ${
              isAmbientStage ? "bg-transparent" : "bg-black"
            }`}
          />
        )}

        {!hasStarted && autoplayCountdown === null && !playbackError && (
          <button
            type="button"
            onClick={handlePosterPlayClick}
            aria-label={`Play ${title}`}
            className="group absolute inset-0 z-20 flex h-full w-full cursor-pointer items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral"
          >
            {!poster && (
              <div
                aria-hidden="true"
                className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-veyro-surface via-veyro-surface-alt to-veyro-coral/20 px-4 text-center"
              >
                <span className="h-14 w-14" />
                {category && (
                  <span className="max-w-full truncate text-xs font-medium text-veyro-muted">
                    {category}
                  </span>
                )}
              </div>
            )}

            <span className="absolute flex h-14 w-14 items-center justify-center rounded-pill border border-white/20 bg-veyro-coral/95 text-white shadow-xl transition group-hover:scale-105 group-hover:bg-veyro-coral motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:h-16 sm:w-16">
              <Play
                size={24}
                fill="currentColor"
                className="ml-0.5"
                aria-hidden="true"
              />
            </span>
          </button>
        )}

        {playbackError && (
          <div
            role="alert"
            className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-veyro-bg/95 p-6 text-center"
          >
            <AlertTriangle
              size={28}
              className="text-veyro-coral"
              aria-hidden="true"
            />
            <p className="max-w-md text-sm font-medium text-white">
              {playbackError}
            </p>
            <Button
              type="button"
              onClick={handleRetryPlayback}
              loading={retrying}
              className="min-h-10 rounded-pill px-5"
            >
              Retry
            </Button>
          </div>
        )}

        {/* Resume where you left off prompt (hidden when ?t= is supplied) */}
        {resumeLabel && autoplayCountdown === null && !playbackError && (
          <div className="absolute bottom-14 left-3 z-30 flex items-center gap-1 rounded-pill border border-white/15 bg-veyro-popover p-1 shadow-xl">
            <button
              type="button"
              onClick={handleResumeClick}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-pill px-3 text-xs font-semibold text-white transition hover:bg-veyro-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <RotateCcw size={14} className="text-veyro-gold" aria-hidden="true" />
              <span>Resume from {resumeLabel}</span>
            </button>
            <button
              type="button"
              aria-label="Dismiss resume prompt"
              onClick={() => setResumePromptSeconds(null)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-pill text-veyro-muted transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* End-of-video Up next autoplay countdown */}
        {autoplayCountdown !== null && autoplayTarget && (
          <div
            role="dialog"
            aria-label="Up next autoplay countdown"
            className="absolute inset-0 z-30 flex items-center justify-center bg-black/85 p-4"
          >
            <div className="w-full max-w-sm rounded-card border border-white/15 bg-veyro-surface p-4 text-center shadow-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider text-veyro-gold">
                Up next in {autoplayCountdown}
              </p>
              <h3 className="mt-1.5 line-clamp-2 text-sm font-bold text-white">
                {autoplayTarget.title}
              </h3>
              {autoplayChannelName && (
                <p className="mt-1 text-xs text-veyro-muted">
                  {autoplayChannelName}
                </p>
              )}

              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setAutoplayCountdown(null)}
                  className="inline-flex min-h-10 items-center justify-center rounded-pill border border-white/15 bg-veyro-bg px-4 text-xs font-semibold text-white transition hover:border-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = autoplayTarget.id;
                    setAutoplayCountdown(null);
                    onAutoplayNavigateRef.current?.(targetId);
                  }}
                  className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-pill bg-veyro-coral px-4 text-xs font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  <FastForward size={14} aria-hidden="true" />
                  <span>Play now</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
