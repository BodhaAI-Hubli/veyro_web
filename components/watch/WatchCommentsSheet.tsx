"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, MessageSquare, X } from "lucide-react";
import { handleDrawerKeyDown } from "@/components/layout/nav-utils";
import { Avatar } from "@/components/ui";
import type { ListVideoCommentsResult } from "@/features/comments";
import { formatCompactCount } from "@/features/videos";
import CommentsSection from "./CommentsSection";

function getFocusableElements(container: HTMLElement | null) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

/**
 * Mobile comment preview card + bottom sheet (below lg) reusing CommentsSection.
 * Pauses the watch video while open and resumes prior play state on close.
 */
export default function WatchCommentsSheet({
  videoId,
  initialData,
  isSignedIn,
}: {
  videoId: string;
  initialData: ListVideoCommentsResult;
  isSignedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const sheetRef = useRef<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const wasPlayingRef = useRef(false);

  const newest = initialData.comments[0] ?? null;

  const pauseWatchVideoIfPlaying = useCallback(() => {
    const videoEl = document.querySelector<HTMLVideoElement>("main video");
    if (videoEl && !videoEl.paused && !videoEl.ended) {
      wasPlayingRef.current = true;
      videoEl.pause();
    } else {
      wasPlayingRef.current = false;
    }
  }, []);

  const resumeWatchVideoIfNeeded = useCallback(() => {
    if (!wasPlayingRef.current) return;
    wasPlayingRef.current = false;
    const videoEl = document.querySelector<HTMLVideoElement>("main video");
    if (videoEl && videoEl.paused && !videoEl.ended) {
      void videoEl.play().catch(() => undefined);
    }
  }, []);

  const closeSheet = useCallback(() => {
    setOpen(false);
    resumeWatchVideoIfNeeded();
    queueMicrotask(() => triggerRef.current?.focus());
  }, [resumeWatchVideoIfNeeded]);

  useEffect(() => {
    if (!open) return;

    queueMicrotask(() => closeRef.current?.focus());

    function onKeyDown(event: KeyboardEvent) {
      handleDrawerKeyDown(
        event,
        getFocusableElements(sheetRef.current),
        document.activeElement,
        closeSheet,
      );
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, closeSheet]);

  function handleOpen() {
    pauseWatchVideoIfPlaying();
    setOpen(true);
  }

  return (
    <div className="mt-4 lg:hidden">
      {/* Single comment preview card */}
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="w-full rounded-card border border-white/[0.08] bg-veyro-surface p-3.5 text-left transition hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-semibold text-white">
            <MessageSquare
              size={15}
              className="text-veyro-muted"
              aria-hidden="true"
            />
            <span>Comments</span>
            <span className="text-xs font-medium text-veyro-muted">
              {formatCompactCount(initialData.totalCount)}
            </span>
          </span>
          <ChevronDown
            size={16}
            className="text-veyro-muted"
            aria-hidden="true"
          />
        </div>

        {!initialData.commentsEnabled ? (
          <p className="mt-2 text-xs text-veyro-muted">
            Comments are turned off for this video.
          </p>
        ) : newest ? (
          <div className="mt-2.5 flex items-start gap-2.5">
            <Avatar
              src={newest.author.avatar_url}
              alt={newest.author.channel_name}
              name={newest.author.channel_name}
              size="xs"
            />
            <p className="line-clamp-2 min-w-0 flex-1 text-xs leading-relaxed text-veyro-secondary">
              <span className="font-semibold text-white">
                {newest.author.channel_name}
              </span>{" "}
              {newest.body}
            </p>
          </div>
        ) : (
          <p className="mt-2 text-xs text-veyro-muted">
            Be the first to comment
          </p>
        )}
      </button>

      {/* Bottom sheet reusing CommentsSection */}
      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close comments"
            onClick={closeSheet}
            className="absolute inset-0 bg-black/75"
          />

          <aside
            ref={sheetRef}
            role="dialog"
            aria-modal="true"
            aria-label="Comments"
            className="absolute inset-x-0 bottom-0 flex h-[76dvh] flex-col rounded-t-card border-t border-white/10 bg-veyro-bg shadow-2xl"
          >
            {/* Swipe-down drag handle */}
            <div
              onTouchStart={(event) => {
                touchStartYRef.current = event.touches[0]?.clientY ?? null;
              }}
              onTouchEnd={(event) => {
                if (touchStartYRef.current === null) return;
                const endY =
                  event.changedTouches[0]?.clientY ?? touchStartYRef.current;
                if (endY - touchStartYRef.current >= 56) {
                  closeSheet();
                }
                touchStartYRef.current = null;
              }}
              className="flex justify-center pb-1 pt-2.5"
            >
              <span
                aria-hidden="true"
                className="h-1 w-10 rounded-pill bg-white/25"
              />
            </div>

            <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-2.5">
              <h2 className="text-sm font-semibold text-white">
                Comments ({formatCompactCount(initialData.totalCount)})
              </h2>
              <button
                ref={closeRef}
                type="button"
                aria-label="Close comments"
                onClick={closeSheet}
                className="inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-veyro-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
              <CommentsSection
                videoId={videoId}
                initialData={initialData}
                isSignedIn={isSignedIn}
              />
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
