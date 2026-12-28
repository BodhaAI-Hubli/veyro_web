"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
<<<<<<< HEAD
import { ArrowDown, ArrowUp, Clapperboard, Gauge } from "lucide-react";
import { EmptyState } from "@/components/ui";
=======
import { ArrowDown, ArrowLeft, ArrowUp, Clapperboard, Gauge } from "lucide-react";
import { EmptyState, IconButton } from "@/components/ui";
import {
  isEffectiveDataSaverEnabled,
  subscribeDataSaver,
  writeDataSaverSetting,
} from "@/components/layout/data-saver";
>>>>>>> feature/mobile-app-ui
import type { ShortFeedItem } from "@/features/videos";
import ShortsPlayerItem from "./ShortsPlayerItem";
import {
  SHORTS_AUTO_ADVANCE_STORAGE_KEY,
  SHORTS_WHEEL_COOLDOWN_MS,
  buildShortPath,
  getShortSlotRole,
  getShortsKeyboardAction,
  getVisibleShortIndices,
<<<<<<< HEAD
  isBrowserDataSaverEnabled,
  mergeUniqueShorts,
=======
>>>>>>> feature/mobile-app-ui
} from "./shorts-utils";

interface ShortsPlayerShellProps {
  initialShorts: ShortFeedItem[];
  initialPage: number;
  initialHasMore: boolean;
  isSignedIn: boolean;
  viewerRegion?: string | null;
}

export default function ShortsPlayerShell({
  initialShorts,
  initialPage,
  initialHasMore,
  isSignedIn,
  viewerRegion = null,
}: ShortsPlayerShellProps) {
  const [items, setItems] = useState<ShortFeedItem[]>(initialShorts);
  const [activeIndex, setActiveIndex] = useState(0);
  const [nextPage, setNextPage] = useState(initialPage + 1);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [isMuted, setIsMuted] = useState(true);
  const [dataSaver, setDataSaver] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [skipNotice, setSkipNotice] = useState<string | null>(null);
  const [issuedAtById, setIssuedAtById] = useState<Record<string, number>>({});

  const inFlightFetchRef = useRef<AbortController | null>(null);
  const refreshingIdsRef = useRef<Set<string>>(new Set());
  const seenIdsRef = useRef<Set<string>>(new Set());
  const touchStartYRef = useRef<number | null>(null);
  const touchIgnoredRef = useRef(false);
  const lastWheelNavMsRef = useRef(0);
  const skipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

<<<<<<< HEAD
  // Sync client-only prefs and timestamps after mount cleanly for cacheComponents
=======
  // Initialize issued timestamps and subscribe to unified Data Saver preference
>>>>>>> feature/mobile-app-ui
  useEffect(() => {
    const now = Date.now();
    const initialMap: Record<string, number> = {};
    for (const entry of initialShorts) {
      initialMap[entry.id] = now;
      seenIdsRef.current.add(entry.id);
    }
<<<<<<< HEAD

    const browserDataSaver = isBrowserDataSaverEnabled();
    let savedAutoAdvance = false;
    try {
      savedAutoAdvance =
        window.localStorage.getItem(SHORTS_AUTO_ADVANCE_STORAGE_KEY) === "1";
    } catch {
      savedAutoAdvance = false;
    }

    queueMicrotask(() => {
      setIssuedAtById((prev) => ({ ...initialMap, ...prev }));
      if (browserDataSaver) {
        setDataSaver(true);
      }
      if (savedAutoAdvance) {
        setAutoAdvance(true);
      }
=======
    const syncDataSaver = () => setDataSaver(isEffectiveDataSaverEnabled());
    queueMicrotask(() => {
      setIssuedAtById((prev) => ({ ...initialMap, ...prev }));
      syncDataSaver();
>>>>>>> feature/mobile-app-ui
    });
    return subscribeDataSaver(syncDataSaver);
  }, [initialShorts]);

  useEffect(() => {
    function handleVisibility() {
      setTabHidden(document.hidden);
    }

    function handleDrawerState(event: Event) {
      const detail = (event as CustomEvent<{ open?: boolean }>).detail;
      if (typeof detail?.open === "boolean") {
        setDrawerOpen(detail.open);
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("veyro:mobile-drawer-state", handleDrawerState);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("veyro:mobile-drawer-state", handleDrawerState);
      inFlightFetchRef.current?.abort();
      if (skipTimerRef.current) {
        clearTimeout(skipTimerRef.current);
      }
    };
  }, []);

  const loadNextPage = useCallback(async () => {
    if (!hasMore || inFlightFetchRef.current) return;

    const controller = new AbortController();
    inFlightFetchRef.current = controller;

    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: "8",
      });
      if (viewerRegion) {
        params.set("region", viewerRegion);
      }
      if (seenIdsRef.current.size > 0) {
        params.set(
          "exclude",
          Array.from(seenIdsRef.current).slice(-60).join(","),
        );
      }

      const response = await fetch(`/api/shorts?${params.toString()}`, {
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

      setItems((prev) => mergeUniqueShorts(prev, incoming, seenIdsRef.current));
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
  }, [hasMore, nextPage, viewerRegion]);

  const navigateStep = useCallback(
    (delta: number) => {
      if (skipTimerRef.current) {
        clearTimeout(skipTimerRef.current);
        skipTimerRef.current = null;
      }
      setSkipNotice(null);

      setActiveIndex((prev) => {
        const clampedDelta = delta > 0 ? 1 : delta < 0 ? -1 : 0;
        const target = Math.max(
          0,
          Math.min(items.length - 1, prev + clampedDelta),
        );
        if (target >= items.length - 2 && hasMore) {
          void loadNextPage();
        }
        return target;
      });
    },
    [hasMore, items.length, loadNextPage],
  );

  // Sync /shorts/<uuid> via history.replaceState with zero server requests
  useEffect(() => {
    const activeItem = items[activeIndex];
    if (!activeItem || typeof window === "undefined") return;
    const targetPath = buildShortPath(activeItem.id);
    if (
      window.location.pathname !== targetPath ||
      window.location.search.includes("v=")
    ) {
      window.history.replaceState(null, "", targetPath);
    }
  }, [activeIndex, items]);

  // Keyboard navigation: ArrowUp, ArrowDown, J, K (ignores inputs and open overlays)
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const action = getShortsKeyboardAction(event, {
        disabled: overlayOpen || drawerOpen,
      });
      if (!action) return;
      event.preventDefault();
      navigateStep(action === "next" ? 1 : -1);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen, navigateStep, overlayOpen]);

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

  const handleToggleAutoAdvance = useCallback(() => {
    setAutoAdvance((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          SHORTS_AUTO_ADVANCE_STORAGE_KEY,
          next ? "1" : "0",
        );
      } catch {
        // Ignore restricted storage cleanly
      }
      return next;
    });
  }, []);

  const handlePlaybackFinished = useCallback(
    (videoId: string) => {
      const current = items[activeIndex];
      if (!current || current.id !== videoId) return;
      if (activeIndex < items.length - 1) {
        navigateStep(1);
      }
    },
    [activeIndex, items, navigateStep],
  );

  const handlePlaybackError = useCallback(
    (videoId: string) => {
      const current = items[activeIndex];
      if (!current || current.id !== videoId) return;
      if (activeIndex >= items.length - 1) return;

      setSkipNotice("Short unavailable — skipping to next.");
      if (skipTimerRef.current) {
        clearTimeout(skipTimerRef.current);
      }
      skipTimerRef.current = setTimeout(() => {
        navigateStep(1);
      }, 1500);
    },
    [activeIndex, items, navigateStep],
  );

  const handleOverlayOpenChange = useCallback(
    (videoId: string, open: boolean) => {
      const current = items[activeIndex];
      if (!current || current.id !== videoId) return;
      setOverlayOpen(open);
    },
    [activeIndex, items],
  );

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
            className="inline-flex h-11 items-center justify-center rounded-control bg-veyro-coral px-5 text-sm font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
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
        const target = event.target as Element | null;
        if (
          target?.closest('[data-shorts-panel="true"]') ||
          target?.closest('[data-shorts-scrubber="true"]')
        ) {
          touchIgnoredRef.current = true;
          touchStartYRef.current = null;
          return;
        }
        touchIgnoredRef.current = false;
        touchStartYRef.current = event.touches[0]?.clientY ?? null;
      }}
      onTouchEnd={(event) => {
        if (touchIgnoredRef.current || touchStartYRef.current === null) {
          touchStartYRef.current = null;
          return;
        }
        const endY = event.changedTouches[0]?.clientY ?? touchStartYRef.current;
        const deltaY = touchStartYRef.current - endY;
        touchStartYRef.current = null;
        if (Math.abs(deltaY) < 48) return;
        navigateStep(deltaY > 0 ? 1 : -1);
      }}
      onWheel={(event) => {
        const target = event.target as Element | null;
        if (
          overlayOpen ||
          drawerOpen ||
          target?.closest('[data-shorts-panel="true"]')
        ) {
          return;
        }
        if (Math.abs(event.deltaY) < 25) return;
        const now = Date.now();
        if (now - lastWheelNavMsRef.current < SHORTS_WHEEL_COOLDOWN_MS) {
          return;
        }
        lastWheelNavMsRef.current = now;
        navigateStep(event.deltaY > 0 ? 1 : -1);
      }}
<<<<<<< HEAD
      className="relative flex h-[calc(100dvh-8rem)] w-full touch-pan-x items-center justify-center overflow-hidden bg-veyro-bg lg:h-[calc(100dvh-4rem)] lg:py-4"
    >
      {/* Desktop ambient backdrop only when Data Saver is off */}
=======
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
>>>>>>> feature/mobile-app-ui
      {!dataSaver && activeItem?.thumbnail_url && (
        <Image
          src={activeItem.thumbnail_url}
          alt=""
          aria-hidden="true"
          fill
          sizes="100vw"
          unoptimized
          className="pointer-events-none hidden scale-110 object-cover opacity-20 blur-2xl lg:block motion-reduce:scale-100 motion-reduce:blur-none"
        />
      )}

      {/* Data Saver toggle chip (44px touch target) */}
      <div className="absolute right-3 top-3 z-30 lg:right-6 lg:top-4">
        <button
          type="button"
          onClick={() => writeDataSaverSetting(!dataSaver)}
          aria-pressed={dataSaver}
          aria-label="Toggle Data Saver mode"
<<<<<<< HEAD
          className={`inline-flex h-11 min-h-11 items-center gap-1.5 rounded-pill border px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
=======
          className={`inline-flex h-11 min-h-11 items-center gap-1.5 rounded-pill border px-3 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
>>>>>>> feature/mobile-app-ui
            dataSaver
              ? "border-veyro-gold/60 bg-veyro-gold/20 text-veyro-gold"
              : "border-white/15 bg-black/65 text-veyro-secondary hover:text-white"
          }`}
        >
          <Gauge size={14} aria-hidden="true" />
          <span>Data Saver {dataSaver ? "On" : "Off"}</span>
        </button>
      </div>

      {/* Auto-skip / unavailability notice */}
      {skipNotice && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute top-16 left-1/2 z-40 -translate-x-1/2 rounded-pill border border-veyro-gold/40 bg-veyro-surface px-4 py-2 text-xs font-semibold text-veyro-gold shadow-xl"
        >
          {skipNotice}
        </div>
      )}

      {/* 3-slot virtualized Shorts stage + external desktop rail */}
      <div className="relative h-full w-full flex-1">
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
              autoAdvance={autoAdvance}
              tabHidden={tabHidden}
              drawerOpen={drawerOpen}
              issuedAtMs={issuedAtById[item.id] ?? null}
              onToggleMute={() => setIsMuted((m) => !m)}
              onToggleAutoAdvance={handleToggleAutoAdvance}
              onRequestUrlRefresh={handleRequestUrlRefresh}
              onPlaybackFinished={handlePlaybackFinished}
              onPlaybackError={handlePlaybackError}
              onOverlayOpenChange={handleOverlayOpenChange}
            />
          );
        })}
      </div>

      {/* Desktop Previous / Next controls beside stage */}
      <div className="relative z-30 mr-4 hidden flex-col gap-3 lg:flex">
        <button
          type="button"
          aria-label="Previous Short"
          onClick={() => navigateStep(-1)}
          disabled={activeIndex === 0}
          className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-pill border border-white/15 bg-veyro-surface/90 text-white transition hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <ArrowUp size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label="Next Short"
          onClick={() => navigateStep(1)}
          disabled={activeIndex >= items.length - 1}
          className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-pill border border-white/15 bg-veyro-surface/90 text-white transition hover:border-white/30 disabled:cursor-not-allowed disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <ArrowDown size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
