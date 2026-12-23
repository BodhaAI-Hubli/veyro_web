"use client";

import { useEffect, useRef, useState } from "react";
import { Play } from "lucide-react";
import videojs from "video.js";
import type Player from "video.js/dist/types/player";
import "video.js/dist/video-js.css";
import { classifyVideoAspectRatio } from "./watch-player-utils";

type VideoPlayerProps = {
  src: string;
  poster?: string | null;
  title: string;
  category?: string | null;
  width?: number | null;
  height?: number | null;
  theaterMode?: boolean;
  onPlaybackQualified?: () => void;
};

const QUALIFIED_PLAYBACK_MS = 5_000;
const MAX_TICK_STEP_MS = 1_500;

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

export default function VideoPlayer({
  src,
  poster,
  title,
  category,
  width,
  height,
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
  const [detectedDimensions, setDetectedDimensions] = useState<{
    src: string;
    width: number;
    height: number;
  } | null>(null);
  const [hasStarted, setHasStarted] = useState(false);

  const effectiveWidth = hasValidDimensions(width, height)
    ? width
    : detectedDimensions?.src === src
      ? detectedDimensions.width
      : null;
  const effectiveHeight = hasValidDimensions(width, height)
    ? height
    : detectedDimensions?.src === src
      ? detectedDimensions.height
      : null;

  const aspectCategory = classifyVideoAspectRatio(
    effectiveWidth,
    effectiveHeight,
  );
  const isAmbientStage =
    aspectCategory === "vertical" || aspectCategory === "square";

  useEffect(() => {
    onPlaybackQualifiedRef.current = onPlaybackQualified;
  }, [onPlaybackQualified]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || player.isDisposed()) return;

    if (isAmbientStage) {
      player.addClass("vjs-veyro-ambient");
    } else {
      player.removeClass("vjs-veyro-ambient");
    }
  }, [isAmbientStage, vjsReady]);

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
      const videoWidth = player.videoWidth();
      const videoHeight = player.videoHeight();
      if (hasValidDimensions(videoWidth, videoHeight)) {
        setDetectedDimensions({
          src,
          width: videoWidth,
          height: videoHeight,
        });
      }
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

  const stageAspectClass = isAmbientStage
    ? "aspect-square sm:aspect-[5/4] max-h-[70dvh]"
    : "aspect-video";

  const safePosterUrl = poster ? poster.replace(/"/g, "%22") : null;

  return (
    <div
      className={`relative w-full overflow-hidden rounded-control border border-white/10 bg-black ${stageAspectClass} ${
        theaterMode ? "lg:max-h-[76vh]" : ""
      }`}
      aria-label={`Video player: ${title}`}
    >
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

      {/* Full-stage player host so controls always span the full stage width */}
      <div className="relative z-10 h-full w-full">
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
            className={`absolute inset-0 h-full w-full object-contain ${
              isAmbientStage ? "bg-transparent" : "bg-black"
            }`}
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
  );
}
