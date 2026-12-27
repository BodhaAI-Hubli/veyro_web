"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Clapperboard, Gauge } from "lucide-react";
import { EmptyState, IconButton } from "@/components/ui";
import {
  isEffectiveDataSaverEnabled,
  subscribeDataSaver,
  writeDataSaverSetting,
} from "@/components/layout/data-saver";
import type { ShortFeedItem } from "@/features/videos";
import ShortsPlayerItem from "./ShortsPlayerItem";
import {
  SHORTS_WHEEL_COOLDOWN_MS,
  getShortSlotRole,
  getVisibleShortIndices,
} from "./shorts-utils";

interface ShortsPlayerShellProps {
  initialShorts: ShortFeedItem[];
  initialPage: number;
  initialHasMore: boolean;
  isSignedIn: boolean;
}

export default function ShortsPlayerShell({
  initialShorts,
  initialPage,
  initialHasMore,
  isSignedIn,
}: ShortsPlayerShellProps) {
  const [items, setItems] = useState<ShortFeedItem[]>(initialShorts);
  const [activeIndex, setActiveIndex] = useState(0);
  const [nextPage, setNextPage] = useState(initialPage + 1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [isMuted, setIsMuted] = useState(true);
  const [dataSaver, setDataSaver] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [issuedAtById, setIssuedAtById] = useState<Record<string, number>>({});

  const inFlightFetchRef = useRef<AbortController | null>(null);
  const refreshingIdsRef = useRef<Set<string>>(new Set());
  const touchStartYRef = useRef<number | null>(null);
  const lastWheelNavMsRef = useRef(0);

  // Initialize issued timestamps and subscribe to unified Data Saver preference
  useEffect(() => {
    const now = Date.now();
    const initialMap: Record<string, number> = {};
    for (const entry of initialShorts) {
      initialMap[entry.id] = now;
    }
    const syncDataSaver = () => setDataSaver(isEffectiveDataSaverEnabled());
    queueMicrotask(() => {
      setIssuedAtById((prev) => ({ ...initialMap, ...prev }));
      syncDataSaver();
    });
    return subscribeDataSaver(syncDataSaver);
  }, [initialShorts]);

  useEffect(() => {
    function handleVisibility() {
      setTabHidden(document.hidden);
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      inFlightFetchRef.current?.abort();
    };
  }, []);

  const loadNextPage = useCallback(async () => {
    if (!hasMore || inFlightFetchRef.current) return;

    const controller = new AbortController();
    inFlightFetchRef.current = controller;

    try {
      const response = await fetch(`/api/shorts?page=${nextPage}&limit=8`, {
        signal: controller.signal,
      });
      if (!response.ok) return;

      const payload = (await response.json()) as {
        shorts?: ShortFeedItem[];
        page?: number;
        hasMore?: boolean;
      };
      const incoming = payload.shorts ?? [];
      const issuedNow = Date.now();

      setItems((prev) => {
        const seen = new Set(prev.map((s) => s.id));
        const fresh = incoming.filter((s) => !seen.has(s.id));
        return fresh.length > 0 ? [...prev, ...fresh] : prev;
      });
      setIssuedAtById((prev) => {
        const next = { ...prev };
        for (const s of incoming) {
          next[s.id] = issuedNow;
        }
        return next;
      });
      setHasMore(Boolean(payload.hasMore));
      setNextPage((payload.page ?? nextPage) + 1);
    } catch {
      // Ignore aborts/network drops cleanly
    } finally {
      if (inFlightFetchRef.current === controller) {
        inFlightFetchRef.current = null;
      }
    }
  }, [hasMore, nextPage]);

  const navigateStep = useCallback(
    (delta: number) => {
      setActiveIndex((prev) => {
        const target = Math.max(0, Math.min(items.length - 1, prev + delta));
        if (target >= items.length - 2 && hasMore) {
          void loadNextPage();
        }
        return target;
      });
    },
    [hasMore, items.length, loadNextPage],
  );

  // Sync ?v= query param smoothly with the active Short without full navigation
  useEffect(() => {
    const activeItem = items[activeIndex];
    if (!activeItem || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("v") !== activeItem.id) {
      url.searchParams.set("v", activeItem.id);
      window.history.replaceState(null, "", `${url.pathname}?${url.searchParams.toString()}`);
    }
  }, [activeIndex, items]);

  // Keyboard navigation (ArrowDown / ArrowUp)
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowDown") {
        event.preventDefault();
        navigateStep(1);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        navigateStep(-1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigateStep]);

  const handleRequestUrlRefresh = useCallback(async (videoId: string) => {
    if (refreshingIdsRef.current.has(videoId)) return;
    refreshingIdsRef.current.add(videoId);

    try {
      const response = await fetch(`/api/shorts/${videoId}/playback`);
      if (!response.ok) return;
      const payload = (await response.json()) as { playbackUrl?: string };
      if (!payload.playbackUrl) return;

      const freshUrl = payload.playbackUrl;
      const now = Date.now();
      setItems((prev) =>
        prev.map((entry) =>
          entry.id === videoId ? { ...entry, playback_url: freshUrl } : entry,
        ),
      );
      setIssuedAtById((prev) => ({ ...prev, [videoId]: now }));
    } catch {
      // Keep current slot stable on transient refresh failure
    } finally {
      refreshingIdsRef.current.delete(videoId);
    }
  }, []);

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <EmptyState
          icon={
            <Clapperboard
              size={24}
              className="text-veyro-muted"
              aria-hidden="true"
            />
          }
          title="No Shorts yet"
          message="Vertical and square clips up to 60 seconds will appear here once creators publish them."
        />
        <div className="mt-5">
          <Link
            href="/studio/upload?mode=short"
            className="inline-flex h-10 items-center justify-center rounded-control bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Create Short
          </Link>
        </div>
      </div>
    );
  }

  const activeItem = items[activeIndex];
  const visibleIndices = getVisibleShortIndices(activeIndex, items.length);

  return (
    <div
      onTouchStart={(event) => {
        touchStartYRef.current = event.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(event) => {
        if (touchStartYRef.current === null) return;
        const endY = event.changedTouches[0]?.clientY ?? touchStartYRef.current;
        const deltaY = touchStartYRef.current - endY;
        touchStartYRef.current = null;
        if (Math.abs(deltaY) < 48) return;
        navigateStep(deltaY > 0 ? 1 : -1);
      }}
      onWheel={(event) => {
        if (Math.abs(event.deltaY) < 25) return;
        const now = Date.now();
        if (now - lastWheelNavMsRef.current < SHORTS_WHEEL_COOLDOWN_MS) {
          return;
        }
        lastWheelNavMsRef.current = now;
        navigateStep(event.deltaY > 0 ? 1 : -1);
      }}
      className="relative flex h-[calc(100dvh-3.5rem)] w-full items-center justify-center overflow-hidden bg-veyro-bg lg:h-[calc(100dvh-4rem)] lg:py-4"
    >
      {/* Mobile Back control since bottom nav is hidden on /shorts */}
      <Link
        href="/"
        aria-label="Back to home"
        className="absolute left-3 top-3 z-30 inline-flex h-11 min-h-11 items-center gap-1.5 rounded-pill border border-white/15 bg-black/70 px-3.5 text-xs font-semibold text-white transition hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral lg:hidden"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        <span>Back</span>
      </Link>

      {/* Single subtle desktop ambient backdrop behind the active Short (omitted under Data Saver) */}
      {!dataSaver && activeItem?.thumbnail_url && (
        <Image
          src={activeItem.thumbnail_url}
          alt=""
          aria-hidden="true"
          fill
          sizes="100vw"
          unoptimized
          className="pointer-events-none hidden scale-110 object-cover opacity-25 blur-2xl lg:block motion-reduce:scale-100 motion-reduce:blur-none"
        />
      )}

      {/* Data Saver toggle chip */}
      <div className="absolute right-3 top-3 z-30 lg:right-6 lg:top-4">
        <button
          type="button"
          onClick={() => writeDataSaverSetting(!dataSaver)}
          aria-pressed={dataSaver}
          aria-label="Toggle Data Saver mode"
          className={`inline-flex h-11 min-h-11 items-center gap-1.5 rounded-pill border px-3 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
            dataSaver
              ? "border-veyro-gold/60 bg-veyro-gold/20 text-veyro-gold"
              : "border-white/15 bg-black/60 text-veyro-secondary hover:text-white"
          }`}
        >
          <Gauge size={13} aria-hidden="true" />
          <span>Data Saver {dataSaver ? "On" : "Off"}</span>
        </button>
      </div>

      {/* 3-slot virtualized Shorts viewport */}
      <div className="relative h-full w-full sm:max-w-[420px]">
        {visibleIndices.map((idx) => {
          const item = items[idx];
          if (!item) return null;
          return (
            <ShortsPlayerItem
              key={item.id}
              item={item}
              role={getShortSlotRole(idx, activeIndex)}
              isSignedIn={isSignedIn}
              isMuted={isMuted}
              dataSaver={dataSaver}
              tabHidden={tabHidden}
              issuedAtMs={issuedAtById[item.id] ?? null}
              onToggleMute={() => setIsMuted((m) => !m)}
              onRequestUrlRefresh={handleRequestUrlRefresh}
            />
          );
        })}
      </div>

      {/* Desktop Previous / Next controls */}
      <div className="relative z-30 ml-5 hidden flex-col gap-3 lg:flex">
        <IconButton
          aria-label="Previous Short"
          onClick={() => navigateStep(-1)}
          disabled={activeIndex === 0}
          variant="subtle"
          className="border border-white/15 bg-veyro-surface/90 text-white disabled:opacity-35"
        >
          <ArrowUp size={20} />
        </IconButton>
        <IconButton
          aria-label="Next Short"
          onClick={() => navigateStep(1)}
          disabled={activeIndex >= items.length - 1}
          variant="subtle"
          className="border border-white/15 bg-veyro-surface/90 text-white disabled:opacity-35"
        >
          <ArrowDown size={20} />
        </IconButton>
      </div>
    </div>
  );
}
