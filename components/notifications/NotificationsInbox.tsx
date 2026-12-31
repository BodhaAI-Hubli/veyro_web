"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Settings } from "lucide-react";
import { Button, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import type {
  NotificationFilter,
  NotificationItem,
} from "@/features/notifications/types";
import { groupNotificationsByImportance } from "@/features/notifications/utils";
import NotificationItemRow from "./NotificationItemRow";

interface NotificationsInboxProps {
  initialNotifications: NotificationItem[];
  initialUnreadCount: number;
  initialFilter?: NotificationFilter;
  initialHasMore?: boolean;
}

const NOTIFICATIONS_UPDATED_EVENT = "veyro:notifications-updated";

function broadcastUnreadCount(unreadCount: number): void {
  window.dispatchEvent(
    new CustomEvent(NOTIFICATIONS_UPDATED_EVENT, { detail: { unreadCount } }),
  );
}

export default function NotificationsInbox({
  initialNotifications,
  initialUnreadCount,
  initialFilter = "all",
  initialHasMore = false,
}: NotificationsInboxProps) {
  const [filter, setFilter] = useState<NotificationFilter>(initialFilter);
  const [items, setItems] = useState<NotificationItem[]>(initialNotifications);
  const [unreadCount, setUnreadCount] = useState<number>(initialUnreadCount);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [limit, setLimit] = useState<number>(30);
  const [loading, setLoading] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const frameId = requestAnimationFrame(() => setNowMs(Date.now()));
    return () => cancelAnimationFrame(frameId);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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

  const fetchList = useCallback(
    async (nextFilter: NotificationFilter, nextLimit: number) => {
      setLoading(true);
      setError(null);

      try {
        const res = await fetch(
          `/api/notifications?filter=${nextFilter}&limit=${nextLimit}`,
          { cache: "no-store" },
        );
        const payload = (await res.json().catch(() => ({}))) as {
          notifications?: NotificationItem[];
          unreadCount?: number;
          hasMore?: boolean;
          error?: string;
        };

        if (!res.ok) {
          setError(payload.error || "Could not load notifications.");
          return;
        }

        const nextItems = Array.isArray(payload.notifications)
          ? payload.notifications
          : [];
        const nextUnread =
          typeof payload.unreadCount === "number" ? payload.unreadCount : 0;

        setItems(nextItems);
        setUnreadCount(nextUnread);
        setHasMore(Boolean(payload.hasMore));
        broadcastUnreadCount(nextUnread);
      } catch {
        setError("Network error while loading notifications.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  function handleFilterChange(nextFilter: NotificationFilter) {
    if (nextFilter === filter) return;
    setFilter(nextFilter);
    setLimit(30);
    void fetchList(nextFilter, 30);
  }

  function handleSelectItem(item: NotificationItem) {
    if (item.isRead) return;
    const optimisticUnread = Math.max(0, unreadCount - 1);
    setItems((prev) =>
      filter === "unread"
        ? prev.filter((row) => row.id !== item.id)
        : prev.map((row) =>
            row.id === item.id ? { ...row, isRead: true } : row,
          ),
    );
    setUnreadCount(optimisticUnread);
    broadcastUnreadCount(optimisticUnread);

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
          setUnreadCount(data.unreadCount);
          broadcastUnreadCount(data.unreadCount);
        }
      })
      .catch(() => undefined);
  }

  async function handleHideItem(item: NotificationItem) {
    const previousItems = items;
    const previousUnread = unreadCount;
    const nextUnread = item.isRead ? unreadCount : Math.max(0, unreadCount - 1);

    setItems((prev) => prev.filter((row) => row.id !== item.id));
    setUnreadCount(nextUnread);
    broadcastUnreadCount(nextUnread);

    try {
      const res = await fetch(
        `/api/notifications/${encodeURIComponent(item.id)}/hide`,
        { method: "PATCH" },
      );
      if (!res.ok) {
        setItems(previousItems);
        setUnreadCount(previousUnread);
        broadcastUnreadCount(previousUnread);
        showToast("Could not hide notification.");
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        unreadCount?: number;
      };
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
        broadcastUnreadCount(data.unreadCount);
      }
    } catch {
      setItems(previousItems);
      setUnreadCount(previousUnread);
      broadcastUnreadCount(previousUnread);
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
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    setError(null);

    try {
      const res = await fetch("/api/notifications/read-all", {
        method: "POST",
      });
      if (!res.ok) {
        setError("Could not mark notifications as read.");
        return;
      }

      setUnreadCount(0);
      broadcastUnreadCount(0);
      setItems((prev) =>
        filter === "unread"
          ? []
          : prev.map((row) => ({ ...row, isRead: true })),
      );
    } catch {
      setError("Network error while updating notifications.");
    } finally {
      setMarkingAll(false);
    }
  }

  const sections = useMemo(() => {
    if (items.length === 0) return [];
    return groupNotificationsByImportance(items, nowMs);
  }, [items, nowMs]);

  return (
    <div className="space-y-5">
      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter notifications"
          className="flex items-center gap-2"
        >
          {(["all", "unread"] as const).map((option) => {
            const active = filter === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => handleFilterChange(option)}
                className={`inline-flex min-h-9 items-center rounded-pill border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral ${
                  active
                    ? "border-transparent bg-veyro-coral text-white"
                    : "border-white/10 bg-veyro-surface text-veyro-secondary hover:border-white/25 hover:text-white"
                }`}
              >
                {option === "all"
                  ? "All"
                  : unreadCount > 0
                    ? `Unread (${unreadCount > 99 ? "99+" : unreadCount})`
                    : "Unread"}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={markingAll || unreadCount === 0}
            onClick={handleMarkAllRead}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            <span>{markingAll ? "Marking..." : "Mark all as read"}</span>
          </Button>

          <Link
            href="/studio/customization"
            aria-label="Notification settings"
            title="Channel & notification settings"
            className="inline-flex h-9 w-9 items-center justify-center rounded-pill border border-white/10 bg-veyro-surface text-veyro-secondary transition hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-veyro-coral"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="rounded-control border border-white/10 bg-veyro-surface px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}

      {error && (
        <ErrorState
          title="Could not refresh notifications"
          message={error}
          onRetry={() => void fetchList(filter, limit)}
        />
      )}

      {loading && items.length === 0 ? (
        <div className="space-y-3 rounded-card border border-white/10 bg-veyro-surface p-4">
          <Skeleton className="h-14 w-full rounded-control" />
          <Skeleton className="h-14 w-full rounded-control" />
          <Skeleton className="h-14 w-full rounded-control" />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-card border border-white/10 bg-veyro-surface p-6">
          <EmptyState
            icon={<Bell size={24} className="text-veyro-muted" aria-hidden="true" />}
            title={
              filter === "unread"
                ? "You're all caught up"
                : "No notifications yet"
            }
            message={
              filter === "unread"
                ? "No unread notifications right now."
                : "New uploads from subscribed channels, comments, likes, and subscribers will appear here."
            }
          />
        </div>
      ) : (
        <div className="overflow-hidden rounded-card border border-white/10 bg-veyro-surface">
          {sections.map((section, idx) => (
            <section
              key={section.label}
              className={idx > 0 ? "border-t border-white/[0.08]" : ""}
            >
              <h2 className="px-4 py-2.5 text-xs font-semibold text-veyro-secondary">
                {section.label}
              </h2>
              <div className="divide-y divide-white/[0.06]">
                {section.items.map((item) => (
                  <NotificationItemRow
                    key={item.id}
                    item={item}
                    onSelect={handleSelectItem}
                    onHide={(target) => void handleHideItem(target)}
                    onMuteChannel={(target, channelId) =>
                      void handleMuteChannel(target, channelId)
                    }
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {hasMore && items.length > 0 && (
        <div className="flex justify-center pt-1">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={loading}
            onClick={() => {
              const nextLimit = Math.min(50, limit + 20);
              setLimit(nextLimit);
              void fetchList(filter, nextLimit);
            }}
          >
            {loading ? "Loading..." : "Load more"}
          </Button>
        </div>
      )}
    </div>
  );
}
