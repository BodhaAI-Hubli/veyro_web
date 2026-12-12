"use client";

import { useEffect, useState } from "react";
import { formatFixedUtcDate, timeAgo } from "@/features/videos/utils";

export interface TimeAgoProps {
  dateTime: string | null | undefined;
  className?: string;
}

const REFRESH_INTERVAL_MS = 60_000;

/**
 * Renders a deterministic UTC calendar date during SSR and initial client
 * render so prerendering and hydration never read `Date.now()`, then switches
 * to a live relative string after mount while the tab is visible.
 */
export default function TimeAgo({ dateTime, className }: TimeAgoProps) {
  const [nowMs, setNowMs] = useState<number | null>(null);

  const fallbackDate = formatFixedUtcDate(dateTime);

  useEffect(() => {
    if (!fallbackDate) return;

    let intervalId: number | null = null;

    const refresh = () => {
      setNowMs(Date.now());
    };

    const startTicker = () => {
      if (intervalId !== null || document.visibilityState !== "visible") {
        return;
      }
      intervalId = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    };

    const stopTicker = () => {
      if (intervalId === null) return;
      window.clearInterval(intervalId);
      intervalId = null;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        refresh();
        startTicker();
      } else {
        stopTicker();
      }
    };

    const initialTimerId = window.setTimeout(refresh, 0);
    startTicker();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearTimeout(initialTimerId);
      stopTicker();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fallbackDate]);

  if (!fallbackDate || !dateTime) {
    return null;
  }

  const label = nowMs === null ? fallbackDate : timeAgo(dateTime, nowMs);

  return (
    <time dateTime={dateTime} className={className}>
      {label}
    </time>
  );
}
