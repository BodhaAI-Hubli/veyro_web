"use client";

import { useRef } from "react";

type VideoPlayerProps = {
  src: string;
  poster?: string | null;
  title: string;
  onPlaybackQualified?: () => void;
};

const QUALIFIED_PLAYBACK_MS = 5_000;
const MAX_TICK_STEP_MS = 1_500;

export default function VideoPlayer({
  src,
  poster,
  title,
  onPlaybackQualified,
}: VideoPlayerProps) {
  const lastTickMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef(0);
  const qualifiedRef = useRef(false);

  function handlePlay() {
    if (qualifiedRef.current) return;
    lastTickMsRef.current = performance.now();
  }

  function handlePauseOrEnd() {
    lastTickMsRef.current = null;
  }

  function handleTimeUpdate(event: React.SyntheticEvent<HTMLVideoElement>) {
    if (qualifiedRef.current || !onPlaybackQualified) return;

    const video = event.currentTarget;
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

    const requiredMs =
      Number.isFinite(video.duration) &&
      video.duration > 0 &&
      video.duration < 5
        ? Math.max(1_000, Math.floor(video.duration * 800))
        : QUALIFIED_PLAYBACK_MS;

    if (accumulatedMsRef.current >= requiredMs) {
      qualifiedRef.current = true;
      onPlaybackQualified();
    }
  }

  return (
    <div
      className="overflow-hidden rounded-control border border-white/10 bg-black"
      aria-label={`Video player: ${title}`}
    >
      <video
        src={src}
        poster={poster || undefined}
        controls
        playsInline
        preload="metadata"
        onPlay={handlePlay}
        onPause={handlePauseOrEnd}
        onEnded={handlePauseOrEnd}
        onTimeUpdate={handleTimeUpdate}
        className="aspect-video w-full object-contain"
      />
    </div>
  );
}
