"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import videojs from "video.js";
import type Player from "video.js/dist/types/player";
import "video.js/dist/video-js.css";
import {
  classifyVideoAspectRatio,
  type VideoAspectCategory,
} from "./watch-player-utils";

type VideoPlayerProps = {
  src: string;
  poster?: string | null;
  title: string;
  category?: string | null;
  theaterMode?: boolean;
  onPlaybackQualified?: () => void;
};

const QUALIFIED_PLAYBACK_MS = 5_000;
const MAX_TICK_STEP_MS = 1_500;

export default function VideoPlayer({
  src,
  poster,
  title,
  category,
  theaterMode = false,
  onPlaybackQualified,
}: VideoPlayerProps) {
  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<Player | null>(null);
  const ssrVideoRef = useRef<HTMLVideoElement | null>(null);
  const onPlaybackQualifiedRef = useRef(onPlaybackQualified);

  const lastTickMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const qualifiedRef = useRef(false);

  const [vjsReady, setVjsReady] = useState(false);
  const [aspectCategory, setAspectCategory] =
    useState<VideoAspectCategory>("landscape");
  const [hasStarted, setHasStarted] = useState(false);

  useEffect(() => {
    onPlaybackQualifiedRef.current = onPlaybackQualified;
  }, [onPlaybackQualified]);

  useEffect(() => {
    const host = playerHostRef.current;
    if (!host) return;

    let cancelled = false;
    host.replaceChildren();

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
      playbackRates: [0.5, 0.75, 1, 1.25, 1.5, 2],
      poster: poster || undefined,
      sources: [{ src, type: "video/mp4" }],
      controlBar: {
        pictureInPictureToggle: true,
      },
      userActions: {
        hotkeys: true,
      },
    });

    playerRef.current = player;

    player.ready(() => {
      if (cancelled) return;
      queueMicrotask(() => {
        if (!cancelled) {
          setVjsReady(true);
        }
      });
    });

    player.on("loadedmetadata", () => {
      if (cancelled) return;
      const width = player.videoWidth();
      const height = player.videoHeight();
      setAspectCategory(classifyVideoAspectRatio(width, height));
    });

    player.on("play", () => {
      if (cancelled) return;
      setHasStarted(true);
      if (qualifiedRef.current) return;
      lastTickMsRef.current = performance.now();
    });

    const handlePauseOrEnd = () => {
      lastTickMsRef.current = null;
    };

    player.on("pause", handlePauseOrEnd);
    player.on("ended", handlePauseOrEnd);

    player.on("timeupdate", () => {
      if (
        cancelled ||
        qualifiedRef.current ||
        !onPlaybackQualifiedRef.current
      ) {
        return;
      }

      if (player.paused() || player.ended()) {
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

      const duration = player.duration();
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

    return () => {
      cancelled = true;
      playerRef.current = null;
      if (!player.isDisposed()) {
        player.dispose();
      }
      host.replaceChildren();
    };
  }, [src, title, poster]);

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

  const isAmbientStage =
    aspectCategory === "vertical" || aspectCategory === "square";

  const videoFrameClass =
    aspectCategory === "vertical"
      ? "relative aspect-[9/16] h-full max-w-full overflow-hidden bg-black shadow-2xl"
      : aspectCategory === "square"
        ? "relative aspect-square h-full max-w-full overflow-hidden bg-black shadow-2xl"
        : "relative h-full w-full bg-black";

  return (
    <div
      className={`relative aspect-video w-full overflow-hidden rounded-control border border-white/10 bg-black ${
        theaterMode ? "lg:max-h-[76vh]" : ""
      }`}
      aria-label={`Video player: ${title}`}
    >
      {/* Single ambient backdrop only for vertical/square videos; never blur the video element */}
      {isAmbientStage && (
        <>
          {poster ? (
            <Image
              src={poster}
              alt=""
              aria-hidden="true"
              fill
              sizes="(max-width: 1280px) 100vw, 1024px"
              unoptimized
              className="pointer-events-none scale-110 object-cover opacity-45 blur-2xl motion-reduce:scale-100 motion-reduce:opacity-30 motion-reduce:blur-none"
            />
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-br from-veyro-surface via-veyro-bg to-veyro-coral/25"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-black/35"
          />
        </>
      )}

      <div
        className={
          isAmbientStage
            ? "relative z-10 flex h-full w-full items-center justify-center"
            : "relative z-10 h-full w-full"
        }
      >
        <div className={videoFrameClass}>
          {/* Video.js mounts its DOM inside this isolated container */}
          <div
            ref={playerHostRef}
            data-vjs-player
            className="h-full w-full"
          />

          {/* SSR / pre-Video.js native video fallback */}
          {!vjsReady && (
            <video
              ref={ssrVideoRef}
              src={src}
              poster={poster || undefined}
              controls
              playsInline
              preload="metadata"
              className="absolute inset-0 h-full w-full object-contain"
            />
          )}

          {!hasStarted && (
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
        </div>
      </div>
    </div>
  );
}
