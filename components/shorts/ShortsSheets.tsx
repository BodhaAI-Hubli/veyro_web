"use client";

import { useEffect, useRef } from "react";
import { MapPin, X } from "lucide-react";
import { handleDrawerKeyDown } from "@/components/layout/nav-utils";
import { Button, Skeleton, TimeAgo } from "@/components/ui";
import CommentsSection from "@/components/watch/CommentsSection";
import { LAUNCH_CITY, getLocalAreaBySlug } from "@/config/hubli-dharwad";
import { getRegionBySlug } from "@/config/regions";
import type { ListVideoCommentsResult } from "@/features/comments";
import { formatViews, type ShortFeedItem } from "@/features/videos";

function getPanelFocusableElements(container: HTMLElement | null) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

function useFocusTrapAndRestore(
  open: boolean,
  panelRef: React.RefObject<HTMLElement | null>,
  closeButtonRef: React.RefObject<HTMLButtonElement | null>,
  onClose: () => void,
) {
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    queueMicrotask(() => closeButtonRef.current?.focus());

    function onKeyDown(event: KeyboardEvent) {
      handleDrawerKeyDown(
        event,
        getPanelFocusableElements(panelRef.current),
        document.activeElement,
        onClose,
      );
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      if (target && target.isConnected && typeof target.focus === "function") {
        queueMicrotask(() => target.focus());
      }
    };
  }, [open, panelRef, closeButtonRef, onClose]);
}

export function ShortCommentsSheet({
  open,
  onClose,
  item,
  isSignedIn,
  commentsLoading,
  commentsError,
  commentsData,
  onRetry,
}: {
  open: boolean;
  onClose: () => void;
  item: ShortFeedItem;
  isSignedIn: boolean;
  commentsLoading: boolean;
  commentsError: string | null;
  commentsData: ListVideoCommentsResult | null;
  onRetry: () => void;
}) {
  const panelRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  useFocusTrapAndRestore(open, panelRef, closeButtonRef, onClose);

  if (!open) return null;

  return (
    <div
      data-shorts-panel="true"
      className="fixed inset-0 z-50 md:static md:inset-auto md:z-auto md:h-full md:w-[340px] lg:w-[380px] md:shrink-0"
    >
      {/* Mobile dark scrim (no backdrop-filter) */}
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close comments"
        onClick={onClose}
        className="absolute inset-0 bg-black/75 md:hidden"
      />

      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Comments"
        className="absolute inset-x-0 bottom-0 flex h-[74dvh] flex-col rounded-t-card border-t border-white/10 bg-veyro-bg shadow-2xl md:static md:h-full md:rounded-card md:border"
      >
        {/* Mobile swipe-down handle */}
        <div
          onTouchStart={(event) => {
            touchStartYRef.current = event.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(event) => {
            if (touchStartYRef.current === null) return;
            const endY = event.changedTouches[0]?.clientY ?? touchStartYRef.current;
            const deltaY = endY - touchStartYRef.current;
            touchStartYRef.current = null;
            if (deltaY >= 56) {
              onClose();
            }
          }}
          className="flex justify-center pb-1 pt-2.5 md:hidden"
        >
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-pill bg-white/25"
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-white">Comments</h2>
            <p className="truncate text-xs text-veyro-muted">{item.title}</p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-veyro-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {commentsLoading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : commentsError ? (
            <div className="py-6 text-center text-sm text-veyro-coral">
              {commentsError}
              <div className="mt-3">
                <Button type="button" size="sm" onClick={onRetry}>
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
      </aside>
    </div>
  );
}

export function ShortDescriptionSheet({
  open,
  onClose,
  item,
  channelName,
}: {
  open: boolean;
  onClose: () => void;
  item: ShortFeedItem;
  channelName: string;
}) {
  const panelRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  useFocusTrapAndRestore(open, panelRef, closeButtonRef, onClose);

  if (!open) return null;

  const district = LAUNCH_CITY.multiDistrictEnabled
    ? getRegionBySlug(item.region)
    : null;
  const localArea = getLocalAreaBySlug(item.area);
  const locationChipLabel = localArea?.nameEn ?? district?.nameEn ?? null;

  return (
    <div
      data-shorts-panel="true"
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close description"
        onClick={onClose}
        className="absolute inset-0 bg-black/75"
      />

      <section
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Short description"
        className="relative z-10 flex max-h-[75dvh] w-full max-w-lg flex-col rounded-t-card border-t border-white/10 bg-veyro-bg shadow-2xl md:rounded-card md:border"
      >
        <div
          onTouchStart={(event) => {
            touchStartYRef.current = event.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(event) => {
            if (touchStartYRef.current === null) return;
            const endY = event.changedTouches[0]?.clientY ?? touchStartYRef.current;
            const deltaY = endY - touchStartYRef.current;
            touchStartYRef.current = null;
            if (deltaY >= 56) {
              onClose();
            }
          }}
          className="flex justify-center pb-1 pt-2.5 md:hidden"
        >
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-pill bg-white/25"
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3">
          <h2 className="text-sm font-semibold text-white">Description</h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close description"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-veyro-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div>
            <h3 className="text-base font-bold leading-snug text-white">
              {item.title}
            </h3>
            <p className="mt-1 text-xs text-veyro-muted">
              {channelName} · {formatViews(item.view_count)} ·{" "}
              <TimeAgo dateTime={item.created_at} />
            </p>
          </div>

          {(locationChipLabel || item.category || item.language) && (
            <div className="flex flex-wrap items-center gap-2">
              {locationChipLabel && (
                <span className="inline-flex items-center gap-1 rounded-pill border border-veyro-gold/40 bg-veyro-gold/15 px-2.5 py-1 text-xs font-semibold text-veyro-gold">
                  <MapPin size={12} aria-hidden="true" />
                  <span>{locationChipLabel}</span>
                </span>
              )}
              {item.category && (
                <span className="rounded-pill border border-veyro-gold/30 bg-veyro-gold/10 px-2.5 py-1 text-xs font-semibold text-veyro-gold">
                  {item.category}
                </span>
              )}
              {item.language && (
                <span className="rounded-pill border border-white/15 bg-veyro-surface px-2.5 py-1 text-xs font-medium text-veyro-secondary">
                  {item.language}
                </span>
              )}
            </div>
          )}

          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-veyro-secondary">
            {item.description?.trim() || "No description provided."}
          </p>
        </div>
      </section>
    </div>
  );
}
