"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Flag, Keyboard, MessageCircle, MoreHorizontal } from "lucide-react";
import LikeButton from "./LikeButton";
import ShareButton from "./ShareButton";
import {
  buildWatchShareUrl,
  buildWhatsAppShareUrl,
  getWatchOverflowMenuItems,
} from "./watch-player-utils";

function emptySubscribe() {
  return () => {};
}

function getClientOriginSnapshot(): string {
  return window.location.origin;
}

function getServerOriginSnapshot(): string {
  return "";
}

export interface WatchActionRowProps {
  videoId: string;
  title: string;
  initialLiked: boolean;
  initialLikeCount: number;
  isSignedIn: boolean;
  isOwnChannel: boolean;
  onReportClick: () => void;
  onOpenShortcuts?: () => void;
  getCurrentTime?: () => number;
  onLikeStateChange?: (state: { liked: boolean; likeCount: number }) => void;
  /** Optional reaction slot (e.g. controlled Like + Dislike buttons). */
  reactionSlot?: ReactNode;
  /** Extensible slot reserved for future action pills (e.g. Save & Theater). */
  extraPills?: ReactNode;
}

export default function WatchActionRow({
  videoId,
  title,
  initialLiked,
  initialLikeCount,
  isSignedIn,
  isOwnChannel,
  onReportClick,
  onOpenShortcuts,
  getCurrentTime,
  onLikeStateChange,
  reactionSlot,
  extraPills,
}: WatchActionRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const origin = useSyncExternalStore(
    emptySubscribe,
    getClientOriginSnapshot,
    getServerOriginSnapshot,
  );
  const whatsAppHref = buildWhatsAppShareUrl(
    title,
    buildWatchShareUrl(origin, videoId),
  );

  const menuItems = getWatchOverflowMenuItems({ isOwnChannel });

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        event.target instanceof Node &&
        !containerRef.current.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div ref={containerRef} className="relative min-w-0 shrink-0">
      <div className="relative min-w-0">
        <div
          role="toolbar"
          aria-label="Video actions"
          className="flex min-h-10 items-center gap-2 overflow-x-auto snap-x snap-mandatory pr-8 @[640px]:pr-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {reactionSlot ?? (
            <LikeButton
              videoId={videoId}
              initialLiked={initialLiked}
              initialLikeCount={initialLikeCount}
              isSignedIn={isSignedIn}
              onLikeStateChange={onLikeStateChange}
            />
          )}

          {extraPills}

          <a
            href={whatsAppHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Share ${title} on WhatsApp`}
            className="inline-flex h-10 min-h-10 shrink-0 snap-start items-center gap-2 rounded-pill border border-white/10 bg-veyro-surface px-4 text-xs font-semibold text-white transition hover:border-white/20 hover:bg-veyro-surface-alt active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <MessageCircle
              size={15}
              className="text-emerald-400"
              aria-hidden="true"
            />
            <span>WhatsApp</span>
          </a>

          <ShareButton
            videoId={videoId}
            title={title}
            getCurrentTime={getCurrentTime}
          />

          {menuItems.length > 0 && (
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="More video actions"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className={`inline-flex h-10 min-h-10 w-10 shrink-0 snap-start items-center justify-center rounded-pill border text-white transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                menuOpen
                  ? "border-veyro-coral/60 bg-veyro-surface-alt"
                  : "border-white/10 bg-veyro-surface hover:border-white/20 hover:bg-veyro-surface-alt"
              }`}
            >
              <MoreHorizontal size={18} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Subtle right-edge scroll fade when watch column is narrow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-veyro-bg to-transparent @[640px]:hidden"
        />
      </div>

      {menuOpen && menuItems.length > 0 && (
        <div
          role="menu"
          aria-label="More video options"
          className="absolute right-0 top-full z-40 mt-2 min-w-[200px] rounded-card border border-white/10 bg-veyro-popover p-1.5 shadow-2xl"
        >
          {menuItems.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                if (item.id === "report") {
                  onReportClick();
                } else if (item.id === "shortcuts") {
                  onOpenShortcuts?.();
                }
              }}
              className="flex min-h-10 w-full items-center gap-2.5 rounded-control px-3 py-2 text-left text-xs font-semibold text-white transition hover:bg-veyro-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              {item.id === "report" ? (
                <Flag size={15} className="text-veyro-muted" aria-hidden="true" />
              ) : (
                <Keyboard
                  size={15}
                  className="text-veyro-muted"
                  aria-hidden="true"
                />
              )}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
