"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { EmptyState } from "@/components/ui";

interface NotificationsMenuProps {
  /** Real unread count from the server; badge only renders when > 0. */
  unreadCount?: number;
}

export default function NotificationsMenu({
  unreadCount = 0,
}: NotificationsMenuProps) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const safeUnread =
    typeof unreadCount === "number" && Number.isFinite(unreadCount)
      ? Math.max(0, Math.floor(unreadCount))
      : 0;

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        aria-label={
          safeUnread > 0
            ? `Notifications (${safeUnread} unread)`
            : "Notifications"
        }
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="relative inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-veyro-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
      >
        <Bell size={21} aria-hidden="true" />
        {safeUnread > 0 && (
          <span
            data-testid="notifications-unread-badge"
            className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-pill bg-veyro-coral px-1 text-[10px] font-bold leading-none text-white tabular-nums"
          >
            {safeUnread > 99 ? "99+" : safeUnread}
          </span>
        )}
      </button>

      {open && (
        <section
          aria-label="Notifications"
          className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-card border border-white/10 bg-veyro-surface shadow-2xl"
        >
          <div className="border-b border-white/[0.08] p-4">
            <h2 className="font-semibold text-white">Notifications</h2>
            <p className="mt-1 text-xs text-veyro-muted">
              {safeUnread > 0
                ? `${safeUnread} unread`
                : "You're all caught up"}
            </p>
          </div>

          <div className="p-3">
            <EmptyState
              icon={
                <Bell
                  size={22}
                  className="text-veyro-muted"
                  aria-hidden="true"
                />
              }
              title="No notifications yet"
              message="Comments, likes, and subscriber updates will appear here."
            />
          </div>
        </section>
      )}
    </div>
  );
}
