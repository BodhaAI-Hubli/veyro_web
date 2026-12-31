"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Settings } from "lucide-react";
import NotificationItemRow from "@/components/notifications/NotificationItemRow";
import { EmptyState, Skeleton } from "@/components/ui";
import type {
  NotificationFilter,
  NotificationItem,
} from "@/features/notifications/types";
import { groupNotificationsByImportance } from "@/features/notifications/utils";

interface NotificationsMenuProps {
  /** Optional initial unread count (used in SSR/tests). */
  unreadCount?: number;
}

const NOTIFICATIONS_UPDATED_EVENT = "veyro:notifications-updated";
const POLL_INTERVAL_MS = 60_000;

export default function NotificationsMenu({
  unreadCount: initialUnreadCount,
}: NotificationsMenuProps) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(
    typeof initialUnreadCount === "number" && Number.isFinite(initialUnreadCount)
      ? Math.max(0, Math.floor(initialUnreadCount))
      : 0,
  );
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [loadedOnce, setLoadedOnce] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const safeUnread =
    typeof unreadCount === "number" && Number.isFinite(unreadCount)
      ? Math.max(0, Math.floor(unreadCount))
      : 0;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const fetchNotifications = useCallback(
    async (nextFilter: NotificationFilter) => {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/notifications?filter=${nextFilter}&limit=20`,
          { cache: "no-store" },
        );
        if (!res.ok) {
          setError("Could not load notifications.");
          return;
        }

        const payload = (await res.json().catch(() => ({}))) as {
          notifications?: NotificationItem[];
          unreadCount?: number;
        };

        if (typeof payload.unreadCount === "number") {
          setUnreadCount(Math.max(0, Math.floor(payload.unreadCount)));
        }
        if (Array.isArray(payload.notifications)) {
          setItems(payload.notifications);
          setLoadedOnce(true);
          setNowMs(Date.now());
        }
      } catch {
        setError("Could not load notifications.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Skip auto-fetch when caller explicitly supplies unreadCount (e.g. static tests)
  useEffect(() => {
    if (typeof initialUnreadCount === "number") return;

    let cancelled = false;

    async function pollUnreadCount() {
      try {
        const res = await fetch("/api/notifications?filter=all&limit=1", {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const payload = (await res.json().catch(() => ({}))) as {
          unreadCount?: number;
        };
        if (!cancelled && typeof payload.unreadCount === "number") {
          setUnreadCount(Math.max(0, Math.floor(payload.unreadCount)));
        }
      } catch {
        // Silent background badge refresh failure should never disrupt navigation
      }
    }

    void pollUnreadCount();

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void pollUnreadCount();
      }
    }, POLL_INTERVAL_MS);

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void pollUnreadCount();
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [initialUnreadCount]);

  useEffect(() => {
    function handleExternalUpdate(event: Event) {
      const detail = (event as CustomEvent<{ unreadCount?: number }>).detail;
      if (typeof detail?.unreadCount === "number") {
        setUnreadCount(Math.max(0, Math.floor(detail.unreadCount)));
      }
    }

    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, handleExternalUpdate);
    return () =>
      window.removeEventListener(
        NOTIFICATIONS_UPDATED_EVENT,
        handleExternalUpdate,
      );
  }, []);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (
        menuRef.current?.contains(target) ||
        target?.closest("[data-notification-row-menu]")
      ) {
        return;
      }
      setOpen(false);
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

  function handleDesktopToggle() {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      void fetchNotifications(filter);
    }
  }

  function handleFilterChange(nextFilter: NotificationFilter) {
    setFilter(nextFilter);
    void fetchNotifications(nextFilter);
  }

  function handleItemSelect(item: NotificationItem) {
    setOpen(false);
    if (item.isRead) return;

    const optimisticUnread = Math.max(0, safeUnread - 1);
    setUnreadCount(optimisticUnread);
    setItems((prev) =>
      filter === "unread"
        ? prev.filter((row) => row.id !== item.id)
        : prev.map((row) =>
            row.id === item.id ? { ...row, isRead: true } : row,
          ),
    );

    void fetch(`/api/notifications/${encodeURIComponent(item.id)}/read`, {
      method: "PATCH",
      keepalive: true,
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json().catch(() => ({}))) as {
          unreadCount?: number;
        };
        if (typeof data.unreadCount === "number") {
          setUnreadCount(Math.max(0, Math.floor(data.unreadCount)));
        }
      })
      .catch(() => undefined);
  }

  async function handleHideItem(item: NotificationItem) {
    const previousItems = items;
    const previousUnread = safeUnread;
    const nextUnread = item.isRead ? safeUnread : Math.max(0, safeUnread - 1);

    setItems((prev) => prev.filter((row) => row.id !== item.id));
    setUnreadCount(nextUnread);

    try {
      const res = await fetch(
        `/api/notifications/${encodeURIComponent(item.id)}/hide`,
        { method: "PATCH" },
      );
      if (!res.ok) {
        setItems(previousItems);
        setUnreadCount(previousUnread);
        showToast("Could not hide notification.");
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        unreadCount?: number;
      };
      if (typeof data.unreadCount === "number") {
        setUnreadCount(Math.max(0, Math.floor(data.unreadCount)));
        window.dispatchEvent(
          new CustomEvent(NOTIFICATIONS_UPDATED_EVENT, {
            detail: { unreadCount: data.unreadCount },
          }),
        );
      }
    } catch {
      setItems(previousItems);
      setUnreadCount(previousUnread);
      showToast("Network error while hiding notification.");
    }
  }

  async function handleMuteChannel(item: NotificationItem, channelId: string) {
    try {
      const res = await fetch("/api/notifications/mute-channel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelId }),
      });
      if (!res.ok) {
        showToast("Could not mute channel notifications.");
        return;
      }
      showToast(`Notifications turned off for ${item.actorName}`);
    } catch {
      showToast("Network error while muting channel.");
    }
  }

  async function handleMarkAllRead() {
    if (markingAll || safeUnread === 0) return;
    setMarkingAll(true);

    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "POST",
      });
      if (!res.ok) return;

      setUnreadCount(0);
      setItems((prev) =>
        filter === "unread"
          ? []
          : prev.map((row) => ({ ...row, isRead: true })),
      );
      window.dispatchEvent(
        new CustomEvent(NOTIFICATIONS_UPDATED_EVENT, {
          detail: { unreadCount: 0 },
        }),
      );
    } finally {
      setMarkingAll(false);
    }
  }

  const sections = useMemo(() => {
    if (items.length === 0) return [];
    return groupNotificationsByImportance(items, nowMs);
  }, [items, nowMs]);

  const badge =
    safeUnread > 0 ? (
      <span
        data-testid="notifications-unread-badge"
        className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-pill bg-veyro-coral px-1 text-[10px] font-bold leading-none text-white tabular-nums"
      >
        {safeUnread > 99 ? "99+" : safeUnread}
      </span>
    ) : null;

  const ariaLabel =
    safeUnread > 0
      ? `Notifications (${safeUnread} unread)`
      : "Notifications";

  return (
    <div ref={menuRef} className="relative">
      {/* Mobile (< md): direct link to full-page /notifications route (CSS-only, no hydration mismatch) */}
      <Link
        href="/notifications"
        aria-label={ariaLabel}
        className="relative inline-flex h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-veyro-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral md:hidden"
      >
        <Bell size={21} aria-hidden="true" />
        {badge}
      </Link>

      {/* Desktop (md+): button opening floating YouTube-style dropdown popover */}
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={handleDesktopToggle}
        className="relative hidden h-11 w-11 min-h-11 min-w-11 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-veyro-surface hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral md:inline-flex"
      >
        <Bell size={21} aria-hidden="true" />
        {badge}
      </button>

      {open && (
        <section
          aria-label="Notifications"
          className="absolute right-0 top-12 z-50 hidden w-[min(440px,calc(100vw-24px))] overflow-hidden rounded-card border border-white/10 bg-veyro-popover shadow-2xl md:block"
        >
          {/* Header: title left, Settings gear + subtle Mark all read right */}
          <div className="border-b border-white/[0.08] px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">
                Notifications
              </h2>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={markingAll || safeUnread === 0}
                  onClick={handleMarkAllRead}
                  className="inline-flex h-8 items-center gap-1 rounded-pill px-2.5 text-[11px] font-medium text-veyro-secondary transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{markingAll ? "Marking..." : "Mark all as read"}</span>
                </button>

                <Link
                  href="/studio/customization"
                  onClick={() => setOpen(false)}
                  aria-label="Notification settings"
                  title="Channel & notification settings"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-pill text-veyro-secondary transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="mt-2.5 flex items-center gap-2">
              {(["all", "unread"] as const).map((option) => {
                const active = filter === option;
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleFilterChange(option)}
                    className={`rounded-pill px-3 py-1 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                      active
                        ? "bg-veyro-coral text-white"
                        : "bg-veyro-surface text-veyro-secondary hover:text-white"
                    }`}
                  >
                    {option === "all" ? "All" : "Unread"}
                  </button>
                );
              })}
            </div>
          </div>

          {toast && (
            <div
              role="status"
              className="border-b border-white/[0.08] bg-veyro-surface px-4 py-2 text-xs font-medium text-white"
            >
              {toast}
            </div>
          )}

          <div className="max-h-[460px] overflow-y-auto">
            {loading && !loadedOnce ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-14 w-full rounded-control" />
                <Skeleton className="h-14 w-full rounded-control" />
                <Skeleton className="h-14 w-full rounded-control" />
              </div>
            ) : error ? (
              <p className="px-4 py-8 text-center text-xs text-veyro-coral">
                {error}
              </p>
            ) : items.length === 0 ? (
              <div className="p-3">
                <EmptyState
                  icon={
                    <Bell
                      size={22}
                      className="text-veyro-muted"
                      aria-hidden="true"
                    />
                  }
                  title={
                    filter === "unread"
                      ? "You're all caught up"
                      : "No notifications yet"
                  }
                  message="Comments, likes, new uploads, and subscriber updates will appear here."
                />
              </div>
            ) : (
              <div>
                {sections.map((section, idx) => (
                  <div
                    key={section.label}
                    className={idx > 0 ? "border-t border-white/[0.08]" : ""}
                  >
                    <p className="px-4 py-2 text-xs font-semibold text-veyro-secondary">
                      {section.label}
                    </p>
                    <div className="divide-y divide-white/[0.04]">
                      {section.items.map((item) => (
                        <NotificationItemRow
                          key={item.id}
                          item={item}
                          compact
                          onSelect={handleItemSelect}
                          onHide={(target) => void handleHideItem(target)}
                          onMuteChannel={(target, channelId) =>
                            void handleMuteChannel(target, channelId)
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-white/[0.08] bg-veyro-bg/40 p-2 text-center">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-9 w-full items-center justify-center rounded-control text-xs font-semibold text-veyro-coral transition hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
            >
              See all notifications
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
