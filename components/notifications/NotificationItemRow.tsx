"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { BellOff, EyeOff, MoreVertical } from "lucide-react";
import { Avatar, TimeAgo } from "@/components/ui";
import type { NotificationItem } from "@/features/notifications/types";
import {
  getMuteTargetChannelId,
  sanitizeNotificationTargetUrl,
} from "@/features/notifications/utils";

interface NotificationItemRowProps {
  item: NotificationItem;
  onSelect?: (item: NotificationItem) => void;
  onHide?: (item: NotificationItem) => void;
  onMuteChannel?: (item: NotificationItem, channelId: string) => void;
  compact?: boolean;
  /** Render the ⋮ menu open inline (for SSR unit tests only). */
  defaultMenuOpen?: boolean;
}

interface MenuCoords {
  top: number;
  left: number;
}

const MENU_WIDTH = 248;

export default function NotificationItemRow({
  item,
  onSelect,
  onHide,
  onMuteChannel,
  compact = false,
  defaultMenuOpen = false,
}: NotificationItemRowProps) {
  const href = sanitizeNotificationTargetUrl(item.targetUrl, "/");
  const muteChannelId = getMuteTargetChannelId(item);
  const showThumbnail =
    item.type !== "subscription" &&
    item.type !== "channel_update" &&
    Boolean(item.videoThumbnailUrl);

  const [menuOpen, setMenuOpen] = useState(defaultMenuOpen);
  const [coords, setCoords] = useState<MenuCoords>({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen || defaultMenuOpen) return;

    function close() {
      setMenuOpen(false);
    }

    function handleMouseDown(event: globalThis.MouseEvent) {
      const target = event.target as Node | null;
      if (
        (menuRef.current && menuRef.current.contains(target)) ||
        (triggerRef.current && triggerRef.current.contains(target))
      ) {
        return;
      }
      close();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);

    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [menuOpen, defaultMenuOpen]);

  function handleMenuToggle(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();

    if (menuOpen) {
      setMenuOpen(false);
      return;
    }

    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const estimatedHeight = muteChannelId ? 104 : 56;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow < estimatedHeight + 12
          ? Math.max(8, rect.top - estimatedHeight - 4)
          : rect.bottom + 4;
      const left = Math.max(
        8,
        Math.min(window.innerWidth - MENU_WIDTH - 8, rect.right - MENU_WIDTH),
      );
      setCoords({ top, left });
    }
    setMenuOpen(true);
  }

  function handleHideClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    setMenuOpen(false);
    onHide?.(item);
  }

  function handleMuteClick(event: MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    setMenuOpen(false);
    if (muteChannelId) {
      onMuteChannel?.(item, muteChannelId);
    }
  }

  const menuContent = (
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Actions for notification from ${item.actorName}`}
      data-notification-row-menu=""
      style={
        defaultMenuOpen
          ? undefined
          : {
              position: "fixed",
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${MENU_WIDTH}px`,
            }
      }
      className="z-[80] overflow-hidden rounded-card border border-white/10 bg-veyro-popover py-1.5 shadow-xl"
    >
      <button
        type="button"
        role="menuitem"
        onClick={handleHideClick}
        className="flex min-h-10 w-full items-center gap-3 px-3.5 py-2 text-left text-xs font-medium text-white transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral"
      >
        <EyeOff
          className="h-4 w-4 shrink-0 text-veyro-secondary"
          aria-hidden="true"
        />
        <span>Hide this notification</span>
      </button>

      {muteChannelId && (
        <button
          type="button"
          role="menuitem"
          onClick={handleMuteClick}
          className="flex min-h-10 w-full items-center gap-3 px-3.5 py-2 text-left text-xs font-medium text-white transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral"
        >
          <BellOff
            className="h-4 w-4 shrink-0 text-veyro-secondary"
            aria-hidden="true"
          />
          <span className="line-clamp-2">
            Turn off all from {item.actorName}
          </span>
        </button>
      )}
    </div>
  );

  return (
    <div
      className={`group relative flex items-start gap-2 transition hover:bg-white/[0.04] ${
        item.isRead ? "opacity-85" : "bg-veyro-coral/[0.04]"
      }`}
    >
      <Link
        href={href}
        onClick={() => onSelect?.(item)}
        className={`flex min-w-0 flex-1 items-start gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-veyro-coral ${
          compact ? "py-2.5 pl-3.5 pr-1" : "py-3.5 pl-4 pr-1"
        }`}
      >
        {/* Column 1: 6px coral unread dot (transparent spacer when read) + 40px channel avatar */}
        <span
          aria-hidden="true"
          className={`mt-4 h-1.5 w-1.5 shrink-0 rounded-pill ${
            item.isRead ? "bg-transparent" : "bg-veyro-coral"
          }`}
        />

        <Avatar
          src={item.actorAvatarUrl}
          alt={`${item.actorName} avatar`}
          name={item.actorName}
          size="md"
          className="shrink-0"
        />

        {/* Column 2: Bold actor/channel name + message + client-safe relative timestamp */}
        <div className="min-w-0 flex-1 space-y-1">
          <p
            className={`text-sm leading-snug text-veyro-secondary ${
              compact ? "line-clamp-2" : "line-clamp-3"
            }`}
          >
            <span className="font-semibold text-white">{item.actorName}</span>{" "}
            <span>{item.message}</span>
          </p>
          <p className="text-xs text-veyro-muted">
            <TimeAgo dateTime={item.createdAt} />
          </p>
        </div>

        {/* Column 3: 16:9 mini video thumbnail (omitted for subscription events) */}
        {showThumbnail && item.videoThumbnailUrl && (
          <div
            className={`relative aspect-video shrink-0 overflow-hidden rounded-control bg-veyro-bg ${
              compact ? "w-20" : "w-20 sm:w-24"
            }`}
          >
            <Image
              src={item.videoThumbnailUrl}
              alt={item.videoTitle || "Video thumbnail"}
              fill
              sizes="96px"
              unoptimized
              className="object-cover"
            />
          </div>
        )}
      </Link>

      {/* Column 4: Vertical three-dot action menu (stops propagation so it never navigates) */}
      <div className={`shrink-0 ${compact ? "pr-1.5 pt-2" : "pr-2 pt-3"}`}>
        <button
          ref={triggerRef}
          type="button"
          aria-label={`More options for notification from ${item.actorName}`}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={handleMenuToggle}
          className="inline-flex h-8 w-8 items-center justify-center rounded-pill text-veyro-muted transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
        >
          <MoreVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {menuOpen &&
        (defaultMenuOpen
          ? menuContent
          : typeof document !== "undefined"
            ? createPortal(menuContent, document.body)
            : null)}
    </div>
  );
}
